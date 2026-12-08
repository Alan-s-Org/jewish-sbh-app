import type { UserRef } from "@sbh/shared";
import { inArray } from "drizzle-orm";
import type { Db } from "../../db";
import { relays, users } from "../../db/schema";
import type { Env } from "../../env";
import { isOnIsland } from "../../lib/users";

/** Prénoms des membres, pour construire les UserRef. Un id inconnu donne un nom vide. */
export async function loadNames(db: Db, ids: readonly (string | null | undefined)[]) {
  const wanted = [...new Set(ids.filter((x): x is string => !!x))];
  const map = new Map<string, string>();
  if (wanted.length === 0) return map;
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, wanted));
  for (const r of rows) map.set(r.id, r.name);
  return map;
}

export const ref = (names: Map<string, string>, id: string): UserRef => ({ id, name: names.get(id) ?? "" });

/** URL publique d'une photo servie par GET /media/:key. */
export function mediaUrl(env: Env, key: string | null): string | null {
  if (!key) return null;
  const base = (env.PUBLIC_URL ?? "").replace(/\/+$/, "");
  return `${base}/media/${encodeURIComponent(key)}`;
}

/** Membres actifs (compte non supprimé). */
async function activeUsers(db: Db) {
  const rows = await db.select().from(users);
  return rows.filter((u) => u.deletedAt === null);
}

/** Tous les membres, ou seulement ceux sur l'île. */
export async function audienceIds(db: Db, audience: "all" | "on_island", now: number) {
  const rows = await activeUsers(db);
  return rows.filter((u) => audience === "all" || isOnIsland(u, now)).map((u) => u.id);
}

/** Équipe à l'instant `now` : Rav, admins, relais dans leurs dates. */
export async function teamIds(db: Db, now: number) {
  const rows = await activeUsers(db);
  const periods = await db.select().from(relays);
  const relayIds = new Set(periods.filter((p) => p.startsAt <= now && now < p.endsAt).map((p) => p.userId));
  return rows.filter((u) => u.role !== "member" || relayIds.has(u.id)).map((u) => u.id);
}
