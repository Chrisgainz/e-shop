import jwt from "jsonwebtoken";
import { ACCESS_TOKEN_EXPIRES_IN } from "../config/auth-config.js";

export function createAccessToken(user) {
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