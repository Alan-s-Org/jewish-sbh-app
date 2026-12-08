import { and, eq } from "drizzle-orm";
import { devices } from "../db/schema";
import { createPushNotifier } from "../notify/fcm";
import { setNotifierFactory } from "../notify/index";
import type { Handlers } from "./types";

/**
 * Lot C : appareils et notifications push (FCM).
 * Les notifications de toute l'API passent par PushNotifier dès que ce module est chargé
 * (il l'est par handlers/index.ts, donc par app.ts et par le Worker).
 */
setNotifierFactory(createPushNotifier);

export const handlers: Handlers = {
  /** Enregistre (ou rattache au membre connecté) le jeton FCM du téléphone. */
  "devices.register": async ({ body, user, db, now }) => {
    await db
      .insert(devices)
      .values({
        token: body.token,
        userId: user.id,
        platform: body.platform,
        createdAt: now,
        lastSeenAt: now,
      })
      .onConflictDoUpdate({
        target: devices.token,
        set: { userId: user.id, platform: body.platform, lastSeenAt: now },
      });
    return { ok: true };
  },

  /** Oublie un jeton du membre connecté. Idempotent : un jeton inconnu ou d'un autre membre ne change rien. */
  "devices.unregister": async ({ params, user, db }) => {
    await db.delete(devices).where(and(eq(devices.token, params.token), eq(devices.userId, user.id)));
    return { ok: true };
  },
};
