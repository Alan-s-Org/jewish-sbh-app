import { eq } from "drizzle-orm";
import { verifyAppleToken } from "../auth/apple";
import { bearer, createSession, deleteSession } from "../auth/session";
import type { Db } from "../db";
import { users } from "../db/schema";
import { csv } from "../env";
import { ApiError } from "../lib/errors";
import { uuidv7 } from "../lib/ids";
import { toCurrentUser, toMe, type UserRow } from "../lib/users";
import type { Handlers } from "./types";

async function signIn(db: Db, row: UserRow, now: number) {
  const session = await createSession(db, row.id, now);
  const me = toMe(await toCurrentUser(db, row, now), now);
  return { ...session, me };
}

export const handlers: Handlers = {
  "auth.apple": async ({ body, db, env, now }) => {
    const id = await verifyAppleToken(body.identityToken, csv(env.APPLE_AUDIENCES));
    let row = await db.select().from(users).where(eq(users.appleSub, id.sub)).get();
    if (row?.deletedAt) throw new ApiError("forbidden", "Ce compte a été supprimé");
    if (!row) {
      const ravEmails = csv(env.RAV_EMAILS).map((e) => e.toLowerCase());
      const name = [body.givenName, body.familyName].filter(Boolean).join(" ").trim();
      const inserted = await db
        .insert(users)
        .values({
          id: uuidv7(now),
          appleSub: id.sub,
          email: id.email,
          name,
          lang: body.lang ?? "fr",
          role: id.email && ravEmails.includes(id.email) ? "rav" : "member",
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: users.appleSub })
        .returning()
        .get();
      // Deux premières connexions simultanées : la seconde relit le compte créé par la première.
      row = inserted ?? (await db.select().from(users).where(eq(users.appleSub, id.sub)).get());
      if (!row) throw new ApiError("internal", "Création du compte impossible");
    } else if (id.email && id.email !== row.email) {
      row = await db
        .update(users)
        .set({ email: id.email, updatedAt: now })
        .where(eq(users.id, row.id))
        .returning()
        .get();
    }
    return signIn(db, row, now);
  },

  "auth.dev": async ({ body, db, env, now }) => {
    if (env.DEV_AUTH !== "1") throw new ApiError("not_found", "Route introuvable");
    const sub = `dev:${body.name.toLowerCase()}`;
    let row = await db.select().from(users).where(eq(users.appleSub, sub)).get();
    if (!row) {
      const inserted = await db
        .insert(users)
        .values({
          id: uuidv7(now),
          appleSub: sub,
          name: body.name,
          lang: body.lang ?? "fr",
          role: body.role ?? "member",
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: users.appleSub })
        .returning()
        .get();
      row = inserted ?? (await db.select().from(users).where(eq(users.appleSub, sub)).get());
      if (!row) throw new ApiError("internal", "Création du compte impossible");
    } else if (body.role && body.role !== row.role) {
      row = await db
        .update(users)
        .set({ role: body.role, updatedAt: now })
        .where(eq(users.id, row.id))
        .returning()
        .get();
    }
    return signIn(db, row, now);
  },

  "auth.logout": async ({ db, c }) => {
    const token = bearer(c.req.header("authorization"));
    if (token) await deleteSession(db, token);
    return { ok: true as const };
  },

  "me.get": async ({ user, now }) => toMe(user, now),
};
