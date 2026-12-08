/**
 * Cible des tests E2E, choisie par E2E_TARGET :
 * - `stack` (défaut) : pile complète locale, app web construite + API `wrangler dev` sur une base D1 neuve et seedée ;
 * - `mock` : app web seule, sur le faux serveur MSW (VITE_MOCK=1), sans API ;
 * - `remote` : un environnement déployé (staging ou aperçu de PR), donné par E2E_WEB_URL et E2E_API_URL.
 *   S'il est derrière Cloudflare Access (le staging l'est), CF_ACCESS_CLIENT_ID et CF_ACCESS_CLIENT_SECRET
 *   donnent le jeton de service qui laisse passer les tests.
 */
export type TargetName = "stack" | "mock" | "remote";

const names: TargetName[] = ["stack", "mock", "remote"];
const name = (process.env.E2E_TARGET ?? "stack") as TargetName;
if (!names.includes(name)) throw new Error(`E2E_TARGET doit valoir ${names.join(", ")} (reçu : ${name})`);

function required(key: string): string {
  const v = process.env[key]?.trim().replace(/\/$/, "");
  if (!v) throw new Error(`${key} est requis avec E2E_TARGET=remote`);
  return v;
}

/** En-têtes du jeton de service Cloudflare Access, ou `null` si la cible n'est pas derrière Access. */
function accessHeaders() {
  const id = process.env.CF_ACCESS_CLIENT_ID?.trim();
  const secret = process.env.CF_ACCESS_CLIENT_SECRET?.trim();
  if (name !== "remote" || !id || !secret) return null;
  return { "cf-access-client-id": id, "cf-access-client-secret": secret };
}

const API_PORT = 8788;
const WEB_PORT = name === "mock" ? 4174 : 4173;

export const target = {
  name,
  /** Ports des serveurs locaux (cibles `stack` et `mock`). */
  apiPort: API_PORT,
  webPort: WEB_PORT,
  webUrl: name === "remote" ? required("E2E_WEB_URL") : `http://localhost:${WEB_PORT}`,
  /** `null` en mode mock : le faux serveur vit dans le navigateur, il n'y a pas d'API à appeler. */
  apiUrl:
    name === "remote" ? required("E2E_API_URL") : name === "stack" ? `http://localhost:${API_PORT}` : null,
  access: accessHeaders(),
} as const;
