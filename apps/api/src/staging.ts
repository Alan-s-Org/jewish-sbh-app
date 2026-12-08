/**
 * Entrée du Worker de staging (env.staging de wrangler.jsonc) : l'app web et l'API à la même adresse.
 *
 * - les fichiers de l'app web sont servis par Cloudflare (liaison ASSETS), sans passer par ce code ;
 * - `/api/*` arrive ici et part vers l'API, sans le préfixe : `/api/health` devient `/health`.
 *
 * Une seule adresse, parce que le staging est derrière Cloudflare Access : la personne s'identifie une fois
 * sur cette adresse, et les appels de l'app à l'API portent son cookie Access. Avec deux adresses, le
 * navigateur n'enverrait pas ce cookie à l'API.
 *
 * La connexion de test (DEV_AUTH=1) y est ouverte : chaque appel à l'API doit donc porter le jeton
 * qu'Access ajoute aux requêtes qu'il laisse passer. Sans lui, 403.
 * La production n'utilise pas ce fichier (son entrée est index.ts).
 */
import { type AccessEnv, accessDenied } from "./auth/access";
import type { Env } from "./env";
import api from "./index";

export interface StagingEnv extends Env, AccessEnv {
  ASSETS: Fetcher;
}

const PREFIX = "/api";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== PREFIX && !url.pathname.startsWith(`${PREFIX}/`)) return env.ASSETS.fetch(request);

    const refusal = await accessDenied(request, env);
    if (refusal) return Response.json({ error: { code: "forbidden", message: refusal } }, { status: 403 });

    url.pathname = url.pathname.slice(PREFIX.length) || "/";
    return api.fetch(new Request(url, request), env, ctx);
  },
  scheduled: (controller, env, ctx) => api.scheduled(controller, env, ctx),
} satisfies ExportedHandler<StagingEnv>;
