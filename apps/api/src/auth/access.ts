import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

/** Réglages Cloudflare Access du staging, fixés au déploiement par la CI (--var). */
export interface AccessEnv {
  /** Adresse de l'équipe Zero Trust, ex. https://<équipe>.cloudflareaccess.com. */
  ACCESS_TEAM_DOMAIN?: string;
  /** Étiquette d'audience (AUD) de l'application Access du staging. */
  ACCESS_AUD?: string;
}

const remoteKeys = new Map<string, JWTVerifyGetKey>();
let testKeys: JWTVerifyGetKey | null = null;

/** Pour les tests : remplace les clés publiques de Cloudflare Access par une clé locale. */
export function setAccessKeys(k: JWTVerifyGetKey | null) {
  testKeys = k;
}

function keysFor(teamDomain: string): JWTVerifyGetKey {
  if (testKeys) return testKeys;
  let keys = remoteKeys.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    remoteKeys.set(teamDomain, keys);
  }
  return keys;
}

/**
 * Vérifie que la requête est passée par Cloudflare Access : Access ajoute un jeton signé
 * (en-tête Cf-Access-Jwt-Assertion) à chaque requête qu'il laisse passer, personne ou jeton de service.
 * Renvoie la raison du refus, ou `null` si la requête est acceptée.
 * Sans réglages, tout est refusé : un staging mal configuré reste fermé plutôt qu'ouvert.
 */
export async function accessDenied(request: Request, env: AccessEnv): Promise<string | null> {
  const teamDomain = env.ACCESS_TEAM_DOMAIN?.replace(/\/+$/, "");
  if (!teamDomain || !env.ACCESS_AUD) return "Cloudflare Access n'est pas configuré sur ce Worker";
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return "Requête non passée par Cloudflare Access";
  try {
    await jwtVerify(token, keysFor(teamDomain), { issuer: teamDomain, audience: env.ACCESS_AUD });
    return null;
  } catch {
    return "Jeton Cloudflare Access invalide";
  }
}
