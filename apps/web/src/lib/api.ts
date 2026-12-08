import {
  buildPath,
  type ErrorBody,
  type RouteBodyInput,
  type RouteId,
  type RouteQueryInput,
  type RouteResponse,
  routes,
} from "@sbh/shared";
import { native } from "./native";

/** Adresse de l'API, sans barre finale. */
export const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:8787").replace(/\/$/, "");

const TOKEN_KEY = "sbh.token";

/**
 * Jeton de session. Lu une fois au démarrage (`session.load()`), puis gardé en mémoire ;
 * écrit dans le stockage du pont natif (localStorage sur le web, Preferences sur téléphone).
 */
let token: string | null = null;
const listeners = new Set<() => void>();

export const session = {
  async load() {
    token = await native().storage.get(TOKEN_KEY);
    return token;
  },
  get: () => token,
  async set(t: string) {
    token = t;
    await native().storage.set(TOKEN_KEY, t);
    for (const l of listeners) l();
  },
  async clear() {
    token = null;
    await native().storage.remove(TOKEN_KEY);
    for (const l of listeners) l();
  },
  /** Prévenu quand le jeton change (connexion, déconnexion, session expirée). */
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorBody | null,
  ) {
    super(body?.error.message ?? `HTTP ${status}`);
  }
  get code() {
    return this.body?.error.code ?? (this.status === 0 ? "network" : "internal");
  }
}

type ParamsOf<K extends RouteId> = (typeof routes)[K] extends { params: unknown }
  ? Record<string, string>
  : never;

export type ApiOpts<K extends RouteId> = {
  params?: ParamsOf<K>;
  query?: RouteQueryInput<K>;
  body?: RouteBodyInput<K>;
  signal?: AbortSignal;
};

/** URL complète d'une route, ex. pour un lien .ics : apiUrl("events.ics", { id }). */
export function apiUrl(id: RouteId, params?: Record<string, string>) {
  return `${API_BASE}${buildPath(routes[id].path, params)}`;
}

/** Client typé par le contrat : api("calls.respond", { params: { id }, body: { answer: "yes" } }). */
export async function api<K extends RouteId>(id: K, opts: ApiOpts<K> = {}): Promise<RouteResponse<K>> {
  const def = routes[id];
  const url = new URL(`${API_BASE}${buildPath(def.path, opts.params)}`);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query as Record<string, unknown>)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  const raw: unknown = opts.body;
  if (raw instanceof Blob) {
    body = raw;
    if (raw.type) headers["content-type"] = raw.type;
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers["content-type"] = "application/json";
  }
  let res: Response;
  try {
    res = await fetch(url, { method: def.method, headers, body, signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiFailure(0, null);
  }
  if (def.response === "raw") return res as RouteResponse<K>;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) await session.clear();
    throw new ApiFailure(res.status, json as ErrorBody | null);
  }
  return json as RouteResponse<K>;
}
