import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import { ApiError } from "../lib/errors";

const APPLE_ISSUER = "https://appleid.apple.com";
let keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(`${APPLE_ISSUER}/auth/keys`));

/** Pour les tests : remplace les clés publiques d'Apple par une clé locale. */
export function setAppleKeys(k: JWTVerifyGetKey) {
  keys = k;
}

export interface AppleIdentity {
  sub: string;
  email: string | null;
}

/** Vérifie le jeton d'identité Sign in with Apple (signature, émetteur, audience, expiration). */
export async function verifyAppleToken(token: string, audiences: string[]): Promise<AppleIdentity> {
  if (audiences.length === 0) throw new ApiError("internal", "APPLE_AUDIENCES n'est pas configuré");
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: APPLE_ISSUER, audience: audiences });
    if (typeof payload.sub !== "string") throw new Error("sub manquant");
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : null;
    return { sub: payload.sub, email };
  } catch {
    throw new ApiError("unauthorized", "Jeton Apple invalide");
  }
}
