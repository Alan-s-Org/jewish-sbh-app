import { isNull } from "drizzle-orm";
import type { Db } from "../../db";
import { users } from "../../db/schema";
import { isOnIsland } from "../../lib/users";

/** Cadre de St Barth (îlets proches compris). Ouest négatif. */
export const ST_BARTH_BOX = { minLat: 17.86, maxLat: 17.97, minLng: -62.96, maxLng: -62.78 } as const;

/** Durée de présence accordée par une position sur l'île. */
export const ON_ISLAND_TTL_MS = 3 * 24 * 60 * 60 * 1000;

/** Précision au-delà de laquelle une position est ignorée (mètres). */
export const MAX_ACCURACY_M = 5000;

export function isInStBarth(lat: number, lng: number): boolean {
  const b = ST_BARTH_BOX;
  return lat >= b.minLat && lat <= b.maxLat && lng >= b.minLng && lng <= b.maxLng;
}

/**
 * Membres qui reçoivent un appel : tous les comptes actifs ("all"),
 * ou seulement ceux sur l'île ("on_island", voir isOnIsland). Utilisable par le Lot C.
 */
export async function audienceIds(db: Db, audience: "on_island" | "all", now: number): Promise<string[]> {
  const rows = await db
    .select({
      id: users.id,
      resident: users.resident,
      onIslandUntil: users.onIslandUntil,
      arrivalAt: users.arrivalAt,
      departureAt: users.departureAt,
    })
    .from(users)
    .where(isNull(users.deletedAt));
  return rows.filter((r) => audience === "all" || isOnIsland(r, now)).map((r) => r.id);
}
