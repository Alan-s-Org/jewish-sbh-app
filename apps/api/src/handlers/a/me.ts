import { eq } from "drizzle-orm";
import {
  callResponses,
  devices,
  eventResponses,
  memberNotes,
  requests,
  sessions,
  users,
} from "../../db/schema";
import { badRequest } from "../../lib/errors";
import { toMe } from "../../lib/users";
import type { Handlers } from "../types";
import { isInStBarth, MAX_ACCURACY_M, ON_ISLAND_TTL_MS } from "./presence";

export const meHandlers: Handlers = {
  "me.update": async ({ body, user, db, now }) => {
    const arrivalAt = body.arrivalAt !== undefined ? body.arrivalAt : user.row.arrivalAt;
    const departureAt = body.departureAt !== undefined ? body.departureAt : user.row.departureAt;
    if (arrivalAt != null && departureAt != null && departureAt < arrivalAt) {
      throw badRequest("La date de départ doit suivre la date d'arrivée");
    }
    const patch: Partial<typeof users.$inferInsert> = { updatedAt: now };
    for (const k of [
      "name",
      "phone",
      "lang",
      "resident",
      "neighborhood",
      "directoryConsent",
      "arrivalAt",
      "departureAt",
    ] as const) {
      if (body[k] !== undefined) (patch as Record<string, unknown>)[k] = body[k];
    }
    if (patch.neighborhood === "") patch.neighborhood = null;
    const row = await db.update(users).set(patch).where(eq(users.id, user.id)).returning().get();
    return toMe({ ...user, row }, now);
  },

  /**
   * Suppression du compte : la ligne reste (historique des appels créés, journal de l'équipe),
   * mais toutes les données personnelles sont effacées, ainsi que les réponses, demandes,
   * notes, appareils et sessions. Une nouvelle connexion Apple crée un compte neuf.
   */
  "me.delete": async ({ user, db, now }) => {
    const id = user.id;
    await db.batch([
      db.delete(sessions).where(eq(sessions.userId, id)),
      db.delete(devices).where(eq(devices.userId, id)),
      db.delete(callResponses).where(eq(callResponses.userId, id)),
      db.delete(eventResponses).where(eq(eventResponses.userId, id)),
      db.delete(requests).where(eq(requests.requesterId, id)),
      db.delete(memberNotes).where(eq(memberNotes.userId, id)),
      db
        .update(users)
        .set({
          appleSub: null,
          email: null,
          name: "",
          phone: null,
          role: "member",
          resident: false,
          neighborhood: null,
          directoryConsent: false,
          onIslandUntil: null,
          arrivalAt: null,
          departureAt: null,
          updatedAt: now,
          deletedAt: now,
        })
        .where(eq(users.id, id)),
    ]);
    return { ok: true as const };
  },

  /**
   * La position n'est ni stockée ni journalisée : seul le résultat (sur l'île jusqu'au…) est gardé.
   * Hors du cadre, une présence encore valide est effacée (le membre a quitté l'île).
   * Une position trop imprécise ne change rien.
   */
  "me.location": async ({ body, user, db, now }) => {
    let until = user.row.onIslandUntil;
    const precise = body.accuracy === undefined || body.accuracy <= MAX_ACCURACY_M;
    if (precise) {
      const next = isInStBarth(body.lat, body.lng) ? now + ON_ISLAND_TTL_MS : null;
      if (next !== until && (next !== null || (until !== null && until > now))) {
        until = next;
        await db.update(users).set({ onIslandUntil: until, updatedAt: now }).where(eq(users.id, user.id));
      }
    }
    const me = toMe({ ...user, row: { ...user.row, onIslandUntil: until } }, now);
    return { onIsland: me.onIsland, onIslandUntil: until };
  },
};
