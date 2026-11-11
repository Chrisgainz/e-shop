import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import pool from "../db.js";

const router = express.Router();

const ACCESS_TOKEN_EXPIRES_IN = "15m";

const REFRESH_TOKEN_EXPIRES_IN = "7d";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
};

function createAccessToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      role: user.role,
    },
    process.env.ACCESS_TOKEN_SECRET,
    {
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    },
  );
}

// REGISTER

router.post("/register", async (req, res) => {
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

    const [existingUsers] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail],
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        error: "E-postadressen är redan registrerad.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.query(
      `INSERT INTO users (email, password_hash, role)
             VALUES (?, ?, 'customer')`,
      [normalizedEmail, passwordHash],
    );

    return res.status(201).json({
      message: "Kontot har skapats.",
      user: {
        id: result.insertId,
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
      `SELECT id, email, password_hash, role
             FROM users
             WHERE email = ?`,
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
      { userId: user.id },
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
      `SELECT id, email, role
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
      { userId: user.id },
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
