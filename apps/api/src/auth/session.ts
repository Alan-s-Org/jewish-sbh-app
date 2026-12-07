import { and, eq, gt, isNull, lt } from "drizzle-orm";
import type { Db } from "../db";
import { sessions, users } from "../db/schema";
import { randomToken, sha256Hex } from "../lib/crypto";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** On ne réécrit last_seen_at qu'au plus une fois par heure. */
const TOUCH_EVERY_MS = 60 * 60 * 1000;

export async function createSession(db: Db, userId: string, now: number) {
  const token = randomToken();
  const expiresAt = now + SESSION_TTL_MS;
  await db.insert(sessions).values({
    tokenHash: await sha256Hex(token),
    userId,
    createdAt: now,
    expiresAt,
    lastSeenAt: now,
  });
  return { token, expiresAt };
}

/** Retrouve le membre d'un jeton valide, ou null. Prolonge la session (glissante). */
export async function findSessionUser(db: Db, token: string, now: number) {
  const hash = await sha256Hex(token);
  const found = await db
    .select({ user: users, session: sessions })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hash), gt(sessions.expiresAt, now), isNull(users.deletedAt)))
    .get();
  if (!found) return null;
  if (now - found.session.lastSeenAt > TOUCH_EVERY_MS) {
    await db
      .update(sessions)
      .set({ lastSeenAt: now, expiresAt: now + SESSION_TTL_MS })
      .where(eq(sessions.tokenHash, hash));
  }
  return found.user;
}

export async function deleteSession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, await sha256Hex(token)));
}

export async function deleteUserSessions(db: Db, userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function purgeExpiredSessions(db: Db, now: number) {
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
}

export function bearer(header: string | undefined): string | null {
  const m = header?.match(/^Bearer\s+(\S+)$/i);
  return m?.[1] ?? null;
}
