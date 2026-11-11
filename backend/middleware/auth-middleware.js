import jwt from "jsonwebtoken";
import pool from "../db.js";

export async function verifyAccessToken(req, res, next) {
  try {
    const accessToken = req.cookies.access_token;

    if (!accessToken) {
      return res.status(401).json({
        error: "Du måste vara inloggad.",
      });
    }

    let payload;

    try {
      payload = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);
    } catch {
      return res.status(401).json({
        error: "Din session har gått ut. Logga in igen.",
      });
    }

    const [users] = await pool.query(
      `SELECT id, email, role
             FROM users
             WHERE id = ?`,
      [payload.userId],
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: "Användaren finns inte längre.",
      });
    }

    req.user = users[0];

    next();
  } catch (error) {
    console.error("Authentication error:", error);

    return res.status(500).json({
      error: "Ett fel uppstod vid autentiseringen.",
    });
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const accessToken = req.cookies.access_token;

    if (!accessToken) {
      return next();
    }

    let payload;

    try {
      payload = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);
    } catch {
      return res.status(401).json({
        error: "Din session har gått ut. Logga in igen.",
      });
    }

    const [users] = await pool.query(
      `SELECT id, email, role
       FROM users
       WHERE id = ?`,
      [payload.userId],
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: "Användaren finns inte längre.",
      });
    }

    req.user = users[0];
    next();
  } catch (error) {
    console.error("Optional authentication error:", error);

    return res.status(500).json({
      error: "Ett fel uppstod vid autentiseringen.",
    });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      error: "Du saknar behörighet för detta.",
    });
  }

  next();
}
