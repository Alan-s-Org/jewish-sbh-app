import {
  buildPath,
  type ErrorBody,
  type RouteBodyInput,
  type RouteId,
  type RouteQueryInput,
  type RouteResponse,
  routes,
} from "@sbh/shared";

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
const TOKEN_KEY = "sbh.token";

export const session = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorBody | null,
  ) {
    super(body?.error.message ?? `Erreur ${status}`);
  }
}

type Opts<K extends RouteId> = {
  params?: Record<string, string>;
  query?: RouteQueryInput<K>;
  body?: RouteBodyInput<K>;
  signal?: AbortSignal;
};

/** Client typé par le contrat : api("calls.respond", { params: { id }, body: { answer: "yes" } }). */
export async function api<K extends RouteId>(id: K, opts: Opts<K> = {}): Promise<RouteResponse<K>> {
  const def = routes[id];
  const url = new URL(buildPath(def.path, opts.params), BASE);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query as Record<string, unknown>)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }
  const headers: Record<string, string> = {};
  const token = session.get();
  if (token) headers.authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  const raw: unknown = opts.body;
  if (raw instanceof Blob) body = raw;
  else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers["content-type"] = "application/json";
  }
  const res = await fetch(url, { method: def.method, headers, body, signal: opts.signal });
  if (def.response === "raw") return res as RouteResponse<K>;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) session.clear();
    throw new ApiFailure(res.status, json as ErrorBody | null);
  }
  return json as RouteResponse<K>;
}
