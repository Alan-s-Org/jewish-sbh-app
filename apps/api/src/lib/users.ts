import { activeRelayEnd, isTeam, type Me } from "@sbh/shared";
import { eq } from "drizzle-orm";
import type { Db } from "../db";
import { relays, type users } from "../db/schema";

export type UserRow = typeof users.$inferSelect;

/** Membre connecté, chargé une fois par requête. */
export interface CurrentUser {
  row: UserRow;
  id: string;
  role: UserRow["role"];
  /** Rav, admin, ou relais dans ses dates à l'instant de la requête. */
  isTeam: boolean;
  relayUntil: number | null;
}

export async function loadRelays(db: Db, userId: string) {
  return db
    .select({ startsAt: relays.startsAt, endsAt: relays.endsAt })
    .from(relays)
    .where(eq(relays.userId, userId));
}

export async function toCurrentUser(db: Db, row: UserRow, now: number): Promise<CurrentUser> {
  const periods = await loadRelays(db, row.id);
  return {
    row,
    id: row.id,
    role: row.role,
    isTeam: isTeam(row.role, periods, now),
    relayUntil: activeRelayEnd(periods, now),
  };
}

/**
 * Présent sur l'île : résident, ou position récente dans le cadre de St Barth,
 * ou dates de séjour (« J'arrive à St Barth ») qui couvrent `now`. Sert à l'audience des appels.
 */
export function isOnIsland(
  r: Pick<UserRow, "resident" | "onIslandUntil" | "arrivalAt" | "departureAt">,
  now: number,
): boolean {
  if (r.resident) return true;
  if (r.onIslandUntil !== null && r.onIslandUntil > now) return true;
  return r.arrivalAt !== null && r.departureAt !== null && r.arrivalAt <= now && now < r.departureAt;
}

export function toMe(u: CurrentUser, now: number): Me {
  const r = u.row;
  const onIsland = isOnIsland(r, now);
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    lang: r.lang,
    role: r.role,
    isTeam: u.isTeam,
    relayUntil: u.relayUntil,
    resident: r.resident,
    neighborhood: r.neighborhood,
    directoryConsent: r.directoryConsent,
    onIsland,
    onIslandUntil: r.onIslandUntil,
    arrivalAt: r.arrivalAt,
    departureAt: r.departureAt,
    needsOnboarding: r.name.trim() === "",
    createdAt: r.createdAt,
  };
}
