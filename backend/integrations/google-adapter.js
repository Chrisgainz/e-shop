import jwt from "jsonwebtoken";
import { z } from "zod";
import { createPublicKey } from "node:crypto";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL ?? "";

const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";

const GoogleClaimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  sub: z.string().min(1),
  email: z.string().email(),
  email_verified: z.boolean(),
  name: z.string().optional(),
});

if (!CLIENT_ID || !CLIENT_SECRET || !CALLBACK_URL) {
  throw new Error("Google is not configured. Check your backend .env.");
}

export function getAuthorizeUrl(state, codeChallenge) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: "openid email profile",
    redirect_uri: CALLBACK_URL,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeCode(code, codeVerifier) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: CALLBACK_URL,
    }),
    signal: AbortSignal.timeout(5000),
  });

  const answer = await response.json();

  if (!response.ok || !answer.id_token) {
    throw new Error(
      `Google refused the code: ${answer.error ?? response.status}`,
    );
  }
  const claims = await verifyGoogleIdToken(answer.id_token);

  return {
    sub: claims.sub,
    email: claims.email,
    emailVerified: claims.email_verified,
    name: claims.name ?? claims.email,
  };
}

async function verifyGoogleIdToken(idToken) {
  const response = await fetch(GOOGLE_JWKS_URL, {
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error("Could not retrieve Google's public keys.");
  }

  const { keys } = await response.json();
  const decoded = jwt.decode(idToken, { complete: true });

  if (!decoded?.header?.kid || decoded.header.alg !== "RS256") {
    throw new Error("Invalid Google ID token.");
  }

  const key = keys.find((item) => item.kid === decoded.header.kid);

  if (!key) {
    throw new Error("Google signing key not found.");
  }

  const publicKey = createPublicKey({
    key,
    format: "jwk",
  });

  const claims = jwt.verify(idToken, publicKey, {
    algorithms: ["RS256"],
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: CLIENT_ID,
  });

  const result = GoogleClaimsSchema.safeParse(claims);

  if (!result.success) {
    throw new Error("Invalid Google ID token claims.");
  }

  return result.data;
}
