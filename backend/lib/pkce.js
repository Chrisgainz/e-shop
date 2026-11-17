import { createHash, randomBytes } from "node:crypto";

export const randomString = () => {
  return randomBytes(32).toString("base64url");
};

export const toCodeChallenge = (codeVerifier) => {
  return createHash("sha256").update(codeVerifier).digest("base64url");
};
