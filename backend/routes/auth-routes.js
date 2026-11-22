import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import pool from "../db.js";
import {
  getAuthorizeUrl,
  exchangeCode,
} from "../integrations/google-adapter.js";
import { randomString, toCodeChallenge } from "../lib/pkce.js";
import { REFRESH_TOKEN_EXPIRES_IN } from "../config/auth-config.js";
import cookieOptions from "../config/cookie-config.js";
import { createAccessToken } from "../lib/token.js";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

const router = express.Router();

// GOOGLE AUTH

router.get("/google", (req, res) => {
  const state = randomString();
  const codeVerifier = randomString();
  const codeChallenge = toCodeChallenge(codeVerifier);

  res.cookie("oauth_state", state, {
    ...cookieOptions,
    path: "/api/auth",
    maxAge: 10 * 60 * 1000,
  });

  res.cookie("oauth_code_verifier", codeVerifier, {
    ...cookieOptions,
    path: "/api/auth",
    maxAge: 10 * 60 * 1000,
  });

  const authorizeUrl = getAuthorizeUrl(state, codeChallenge);

  return res.redirect(authorizeUrl);
});

// GOOGLE CALLBACK

router.get("/google/callback", async (req, res) => {
  try {
    const { code, state, error } = req.query;

    const savedState = req.cookies.oauth_state;
    const codeVerifier = req.cookies.oauth_code_verifier;

    if (error) {
      return res.redirect(`${FRONTEND_URL}/login?error=google_cancelled`);
    }

    if (typeof code !== "string" || typeof state !== "string" || !savedState) {
      return res.redirect(`${FRONTEND_URL}/login?error=google_failed`);
    }

    const receivedState = Buffer.from(state);
    const expectedState = Buffer.from(savedState);

    if (
      receivedState.length !== expectedState.length ||
      !crypto.timingSafeEqual(receivedState, expectedState)
    ) {
      res.clearCookie("oauth_state", {
        ...cookieOptions,
        path: "/api/auth",
      });

      res.clearCookie("oauth_code_verifier", {
        ...cookieOptions,
        path: "/api/auth",
      });

      return res.redirect(`${FRONTEND_URL}/login?error=google_failed`);
    }

    if (!codeVerifier) {
      res.clearCookie("oauth_state", {
        ...cookieOptions,
        path: "/api/auth",
      });

      res.clearCookie("oauth_code_verifier", {
        ...cookieOptions,
        path: "/api/auth",
      });

      return res.redirect(`${FRONTEND_URL}/login?error=google_failed`);
    }

    res.clearCookie("oauth_state", {
      ...cookieOptions,
      path: "/api/auth",
    });

    res.clearCookie("oauth_code_verifier", {
      ...cookieOptions,
      path: "/api/auth",
    });

    const googleUser = await exchangeCode(code, codeVerifier);

    if (googleUser.emailVerified !== true) {
      return res.redirect(
        `${FRONTEND_URL}/login?error=google_no_verified_email`,
      );
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [identities] = await connection.query(
        `SELECT u.id, u.email, u.username, u.role
     FROM user_identities ui
     JOIN users u ON ui.user_id = u.id
     WHERE ui.provider = 'google'
     AND ui.provider_sub = ?`,
        [googleUser.sub],
      );

      let user;

      if (identities.length > 0) {
        user = identities[0];
      } else {
        const baseUsername = (googleUser.name || googleUser.email.split("@")[0])
          .normalize("NFKD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9_]/g, "")
          .slice(0, 14);

        const usernameBase =
          baseUsername.length >= 3 ? baseUsername : "googleuser";

        let username;
        let usernameNormalized;
        let counter = 0;

        while (true) {
          const suffix = counter === 0 ? "" : `_${counter}`;
          username = `${usernameBase.slice(0, 20 - suffix.length)}${suffix}`;
          usernameNormalized = username.toLowerCase();

          const [existing] = await connection.query(
            `SELECT id FROM users
         WHERE username_normalized = ?`,
            [usernameNormalized],
          );

          if (existing.length === 0) {
            break;
          }

          counter++;
        }

        const [result] = await connection.query(
          `INSERT INTO users
       (username, username_normalized, email, password_hash, role)
       VALUES (?, ?, ?, NULL, 'customer')`,
          [username, usernameNormalized, googleUser.email.toLowerCase()],
        );

        await connection.query(
          `INSERT INTO user_identities
       (user_id, provider, provider_sub)
       VALUES (?, 'google', ?)`,
          [result.insertId, googleUser.sub],
        );

        user = {
          id: result.insertId,
          email: googleUser.email.toLowerCase(),
          username,
          role: "customer",
        };
      }

      const accessToken = createAccessToken(user);

      const refreshToken = jwt.sign(
        { userId: user.id, jti: crypto.randomUUID() },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: REFRESH_TOKEN_EXPIRES_IN },
      );

      const refreshTokenHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await connection.query(
        `INSERT INTO refresh_tokens
   (user_id, token_hash, expires_at)
   VALUES (?, ?, ?)`,
        [user.id, refreshTokenHash, expiresAt],
      );

      await connection.commit();

      res.cookie("access_token", accessToken, {
        ...cookieOptions,
        path: "/",
        maxAge: 15 * 60 * 1000,
      });

      res.cookie("refresh_token", refreshToken, {
        ...cookieOptions,
        path: "/api/auth",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return res.redirect(`${FRONTEND_URL}/google/callback`);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Google callback error:", error);

    res.clearCookie("oauth_state", {
      ...cookieOptions,
      path: "/api/auth",
    });

    res.clearCookie("oauth_code_verifier", {
      ...cookieOptions,
      path: "/api/auth",
    });

    return res.redirect(`${FRONTEND_URL}/login?error=google_failed`);
  }
});

// REGISTER

router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "Användarnamn, E-post och lösenord måste anges.",
      });
    }

    if (username.trim().length < 3 || username.trim().length > 20) {
      return res.status(400).json({
        error: "Användarnamnet måste vara mellan 3 och 20 tecken.",
      });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      return res.status(400).json({
        error:
          "Användarnamnet får endast innehålla bokstäver, siffror och understreck.",
      });
    }

    const normalizedUsername = username.trim();
    const usernameNormalized = normalizedUsername.toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        error: "Ogiltig e-postadress.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: "Lösenordet måste vara minst 8 tecken.",
      });
    }

    const [existingUsernames] = await pool.query(
      `SELECT id FROM users
   WHERE username_normalized = ?`,
      [usernameNormalized],
    );

    if (existingUsernames.length > 0) {
      return res.status(409).json({
        error: "Användarnamnet är redan upptaget.",
      });
    }

    const [existingUsers] = await pool.query(
      `SELECT id FROM users
   WHERE email = ?
   AND password_hash IS NOT NULL`,
      [normalizedEmail],
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        error: "E-postadressen är redan registrerad.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.query(
      `INSERT INTO users
   (username, username_normalized, email, password_hash, role)
   VALUES (?, ?, ?, ?, 'customer')`,
      [normalizedUsername, usernameNormalized, normalizedEmail, passwordHash],
    );

    return res.status(201).json({
      message: "Kontot har skapats.",
      user: {
        id: result.insertId,
        username: normalizedUsername,
        email: normalizedEmail,
        role: "customer",
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    return res.status(500).json({
      error: "Ett fel uppstod vid registreringen.",
    });
  }
});

// LOGIN

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "E-post och lösenord måste anges.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [users] = await pool.query(
      `SELECT id, username, email, password_hash, role
   FROM users
   WHERE email = ?
   AND password_hash IS NOT NULL`,
      [normalizedEmail],
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: "Felaktig e-postadress eller lösenord.",
      });
    }

    const user = users[0];

    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({
        error: "Felaktig e-postadress eller lösenord.",
      });
    }

    const accessToken = createAccessToken(user);

    const refreshToken = jwt.sign(
      { userId: user.id, jti: crypto.randomUUID() },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRES_IN },
    );

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO refresh_tokens
             (user_id, token_hash, expires_at)
             VALUES (?, ?, ?)`,
      [user.id, refreshTokenHash, expiresAt],
    );

    res.cookie("access_token", accessToken, {
      ...cookieOptions,
      path: "/",
      maxAge: 15 * 60 * 1000,
    });

    res.cookie("refresh_token", refreshToken, {
      ...cookieOptions,
      path: "/api/auth",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: "Inloggningen lyckades.",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      error: "Ett fel uppstod vid inloggningen.",
    });
  }
});

// REFRESH

router.post("/refresh", async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();

    const refreshToken = req.cookies.refresh_token;

    if (!refreshToken) {
      return res.status(401).json({
        error: "Ingen refresh-token hittades.",
      });
    }

    let payload;

    try {
      payload = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch {
      return res.status(401).json({
        error: "Refresh-token är ogiltig eller har gått ut.",
      });
    }

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    await connection.beginTransaction();
    transactionStarted = true;

    const [sessions] = await connection.query(
      `SELECT id, user_id
       FROM refresh_tokens
       WHERE token_hash = ?
       AND revoked_at IS NULL
       AND expires_at > NOW()
       FOR UPDATE`,
      [refreshTokenHash],
    );

    if (
      sessions.length === 0 ||
      String(sessions[0].user_id) !== String(payload.userId)
    ) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(401).json({
        error: "Sessionen är inte längre giltig.",
      });
    }

    const session = sessions[0];

    const [users] = await connection.query(
      `SELECT id, username, email, role
       FROM users
       WHERE id = ?`,
      [session.user_id],
    );

    if (users.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(401).json({
        error: "Användaren kunde inte hittas.",
      });
    }

    const user = users[0];

    const accessToken = createAccessToken(user);

    const newRefreshToken = jwt.sign(
      { userId: user.id, jti: crypto.randomUUID() },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRES_IN },
    );

    const newRefreshTokenHash = crypto
      .createHash("sha256")
      .update(newRefreshToken)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [updateResult] = await connection.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW()
       WHERE id = ?
       AND revoked_at IS NULL`,
      [session.id],
    );

    if (updateResult.affectedRows !== 1) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(401).json({
        error: "Sessionen har redan förnyats.",
      });
    }

    await connection.query(
      `INSERT INTO refresh_tokens
       (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`,
      [user.id, newRefreshTokenHash, expiresAt],
    );

    await connection.commit();
    transactionStarted = false;

    res.cookie("access_token", accessToken, {
      ...cookieOptions,
      path: "/",
      maxAge: 15 * 60 * 1000,
    });

    res.cookie("refresh_token", newRefreshToken, {
      ...cookieOptions,
      path: "/api/auth",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: "Sessionen har förnyats.",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error("Refresh error:", error);

    return res.status(500).json({
      error: "Ett fel uppstod vid förnyelse av sessionen.",
    });
  } finally {
    connection?.release();
  }
});

// LOGOUT

router.post("/logout", async (req, res) => {
  try {
    const refreshToken = req.cookies.refresh_token;

    if (refreshToken) {
      const refreshTokenHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");

      await pool.query(
        `UPDATE refresh_tokens
                 SET revoked_at = NOW()
                 WHERE token_hash = ?
                 AND revoked_at IS NULL`,
        [refreshTokenHash],
      );
    }

    res.clearCookie("access_token", {
      ...cookieOptions,
      path: "/",
    });

    res.clearCookie("refresh_token", {
      ...cookieOptions,
      path: "/api/auth",
    });

    return res.status(200).json({
      message: "Du har loggats ut.",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      error: "Ett fel uppstod vid utloggningen.",
    });
  }
});

export default router;
