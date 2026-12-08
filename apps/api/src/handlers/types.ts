import type { RouteBody, RouteId, RouteParams, RouteQuery, RouteResponse, Routes } from "@sbh/shared";
import type { Context } from "hono";
import type { Db } from "../db";
import type { Env } from "../env";
import type { CurrentUser } from "../lib/users";
import type { Notifier } from "../notify";

export type AppEnv = {
  Bindings: Env;
  Variables: { db: Db; now: number; user: CurrentUser | null; notifier: Notifier };
};

/** Ce que reçoit chaque handler : entrées déjà validées par le contrat zod. */
export interface HandlerCtx<K extends RouteId> {
  params: RouteParams<K>;
  query: RouteQuery<K>;
  body: RouteBody<K>;
  /** Non null sauf sur les routes publiques. */
  user: Routes[K]["access"] extends "public" ? CurrentUser | null : CurrentUser;
  db: Db;
  env: Env;
  /** Instant de la requête (ms). À utiliser plutôt que Date.now() pour rester testable. */
  now: number;
  notify: Notifier;
  /** Inscrit une action de l'équipe dans le journal (audit_log). */
  audit(action: string, target?: string | null): Promise<void>;
  /** Contexte Hono brut (en-têtes, waitUntil…). */
  c: Context<AppEnv>;
}

export type Handler<K extends RouteId> = (ctx: HandlerCtx<K>) => Promise<RouteResponse<K>>;

/** Chaque lot exporte un objet `handlers` de ce type, avec seulement ses routes. */
export type Handlers = { [K in RouteId]?: Handler<K> };
