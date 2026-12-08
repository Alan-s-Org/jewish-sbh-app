import { hasAccess, type RouteDef, type RouteId, routes } from "@sbh/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { bearer, findSessionUser } from "./auth/session";
import { getDb } from "./db";
import { auditLog } from "./db/schema";
import { csv } from "./env";
import { allHandlers } from "./handlers";
import type { AppEnv, Handler, HandlerCtx, Handlers } from "./handlers/types";
import { ApiError } from "./lib/errors";
import { uuidv7 } from "./lib/ids";
import { toCurrentUser } from "./lib/users";
import { createNotifier } from "./notify";

function parse<T>(schema: z.ZodType<T>, value: unknown, where: string): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new ApiError("bad_request", `Entrée invalide (${where})`, z.treeifyError(r.error));
  return r.data;
}

/**
 * Construit l'API à partir du contrat : chaque route du registre est montée,
 * avec contrôle d'accès et validation zod. Sans handler, une route répond 501.
 */
export function createApp(handlers: Handlers = allHandlers) {
  const app = new Hono<AppEnv>();

  app.use("*", async (c, next) => {
    const origins = csv(c.env.CORS_ORIGINS);
    return cors({
      origin: (o) => (origins.includes(o) ? o : null),
      allowHeaders: ["Authorization", "Content-Type"],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      maxAge: 86400,
    })(c, next);
  });

  app.use("*", async (c, next) => {
    const db = getDb(c.env.DB);
    const now = Date.now();
    c.set("db", db);
    c.set("now", now);
    c.set("notifier", createNotifier(c.env, db));
    const token = bearer(c.req.header("authorization"));
    const row = token ? await findSessionUser(db, token, now) : null;
    c.set("user", row ? await toCurrentUser(db, row, now) : null);
    await next();
  });

  app.get("/health", (c) => c.json({ ok: true }));

  for (const [id, def] of Object.entries(routes) as [RouteId, RouteDef][]) {
    const handler = handlers[id] as Handler<RouteId> | undefined;
    const method = def.method.toLowerCase() as "get" | "post" | "put" | "patch" | "delete";

    app[method](def.path, async (c) => {
      const user = c.get("user");
      if (!hasAccess(def.access, user)) {
        throw user
          ? new ApiError("forbidden", "Accès réservé à l'équipe")
          : new ApiError("unauthorized", "Connexion requise");
      }
      if (!handler)
        throw new ApiError("not_implemented", `${id} n'est pas encore disponible (lot ${def.lot})`);

      const params = def.params ? parse(def.params, c.req.param(), "chemin") : undefined;
      const query = def.query ? parse(def.query, c.req.query(), "paramètres") : undefined;
      let body: unknown;
      if (def.body === "binary") {
        body = await c.req.arrayBuffer();
      } else if (def.body) {
        const json = await c.req.json().catch(() => {
          throw new ApiError("bad_request", "Corps JSON attendu");
        });
        body = parse(def.body, json, "corps");
      }

      const db = c.get("db");
      const now = c.get("now");
      const ctx = {
        params,
        query,
        body,
        user,
        db,
        env: c.env,
        now,
        notify: c.get("notifier"),
        c,
        audit: async (action: string, target: string | null = null) => {
          if (!user) return;
          await db
            .insert(auditLog)
            .values({ id: uuidv7(now), actorId: user.id, action, target, createdAt: now });
        },
      } as HandlerCtx<RouteId>;

      const out = await handler(ctx);
      if (def.response === "raw") return out as Response;
      const checked = def.response.safeParse(out);
      if (!checked.success) {
        console.error(`[api] réponse hors contrat pour ${id}`, z.treeifyError(checked.error));
        throw new ApiError("internal", "Réponse hors contrat");
      }
      return c.json(checked.data as object);
    });
  }

  app.notFound((c) => c.json({ error: { code: "not_found", message: "Route introuvable" } }, 404));

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
    }
    console.error("[api] erreur", err);
    return c.json({ error: { code: "internal", message: "Erreur interne" } }, 500);
  });

  return app;
}
