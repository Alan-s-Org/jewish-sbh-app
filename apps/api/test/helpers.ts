import { env } from "cloudflare:workers";
import { buildPath, type RouteBodyInput, type RouteId, routes } from "@sbh/shared";
import { createApp } from "../src/app";
import { allHandlers } from "../src/handlers";
import type { Handlers } from "../src/handlers/types";

/**
 * Appelle l'API en mémoire. `overrides` remplace des handlers (tests du montage).
 * Exemple : await call("me.get", { token })
 */
export function makeClient(overrides: Handlers = {}) {
  const app = createApp({ ...allHandlers, ...overrides });
  return async function call<K extends RouteId>(
    id: K,
    opts: {
      token?: string;
      params?: Record<string, string>;
      query?: Record<string, string>;
      body?: RouteBodyInput<K> | unknown;
      headers?: Record<string, string>;
    } = {},
  ) {
    const def = routes[id];
    const qs = opts.query ? `?${new URLSearchParams(opts.query)}` : "";
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    let body: BodyInit | undefined;
    if (opts.body instanceof ArrayBuffer || opts.body instanceof Blob) body = opts.body;
    else if (opts.body !== undefined) {
      body = JSON.stringify(opts.body);
      headers["content-type"] = "application/json";
    }
    const res = await app.request(
      `${buildPath(def.path, opts.params)}${qs}`,
      { method: def.method, headers, body },
      env,
    );
    const text = await res.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {}
    // biome-ignore lint/suspicious/noExplicitAny: confort des tests
    return { status: res.status, json: json as any, res };
  };
}

/** Crée (ou retrouve) un membre de test et renvoie son jeton. */
export async function devLogin(
  call: ReturnType<typeof makeClient>,
  name: string,
  role: "member" | "admin" | "rav" = "member",
) {
  const r = await call("auth.dev", { body: { name, role } });
  if (r.status !== 200) throw new Error(`devLogin: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json as { token: string; me: { id: string } };
}
