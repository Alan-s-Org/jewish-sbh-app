import { isTeam, type MemberNote, type Relay } from "@sbh/shared";
import { and, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Db } from "../db";
import { auditLog, memberNotes, relays, users } from "../db/schema";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { uuidv7 } from "../lib/ids";
import { buildDirectory } from "./d/directory";
import type { Handlers } from "./types";

/**
 * Lot D : Équipe : rôles, relais, annuaire, notes, journal.
 *
 * Journal (audit_log) : role.update:<nouveau rôle>, relay.create, relay.delete, directory.read,
 * note.create, note.update, note.delete. La cible est l'id du membre concerné.
 */

const AUDIT_LIMIT = 200;

async function activeUser(db: Db, id: string, what = "Membre") {
  const row = await db.select().from(users).where(eq(users.id, id)).get();
  if (!row || row.deletedAt !== null) throw notFound(what);
  return row;
}

const relayUser = alias(users, "relay_user");
const relayCreator = alias(users, "relay_creator");

function relaysQuery(db: Db) {
  return db
    .select({
      id: relays.id,
      startsAt: relays.startsAt,
      endsAt: relays.endsAt,
      createdAt: relays.createdAt,
      userId: relayUser.id,
      userName: relayUser.name,
      creatorId: relayCreator.id,
      creatorName: relayCreator.name,
    })
    .from(relays)
    .innerJoin(relayUser, eq(relayUser.id, relays.userId))
    .innerJoin(relayCreator, eq(relayCreator.id, relays.createdBy));
}

type RelayRow = Awaited<ReturnType<ReturnType<typeof relaysQuery>["all"]>>[number];

function toRelay(r: RelayRow, now: number): Relay {
  return {
    id: r.id,
    user: { id: r.userId, name: r.userName },
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    active: r.startsAt <= now && now < r.endsAt,
    createdBy: { id: r.creatorId, name: r.creatorName },
    createdAt: r.createdAt,
  };
}

const noteAuthor = alias(users, "note_author");
const auditActor = alias(users, "audit_actor");

async function loadNote(db: Db, userId: string, noteId: string): Promise<MemberNote> {
  const r = await db
    .select({ note: memberNotes, authorName: noteAuthor.name })
    .from(memberNotes)
    .innerJoin(noteAuthor, eq(noteAuthor.id, memberNotes.authorId))
    .where(and(eq(memberNotes.id, noteId), eq(memberNotes.userId, userId)))
    .get();
  if (!r) throw notFound("Note");
  return {
    id: r.note.id,
    userId: r.note.userId,
    body: r.note.body,
    author: { id: r.note.authorId, name: r.authorName },
    createdAt: r.note.createdAt,
    updatedAt: r.note.updatedAt,
  };
}

/** Seuls l'auteur d'une note et le Rav peuvent la modifier ou la supprimer. */
function canEditNote(note: MemberNote, user: { id: string; role: string }) {
  return note.author.id === user.id || user.role === "rav";
}

export const handlers: Handlers = {
  // ── Rôles ─────────────────────────────────────────────────

  "team.users": async ({ db, now }) => {
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
        deletedAt: users.deletedAt,
      })
      .from(users)
      .all();
    const periods = await db
      .select({ userId: relays.userId, startsAt: relays.startsAt, endsAt: relays.endsAt })
      .from(relays)
      .all();
    return {
      users: rows
        .filter((u) => u.deletedAt === null)
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          isTeam: isTeam(
            u.role,
            periods.filter((p) => p.userId === u.id),
            now,
          ),
          createdAt: u.createdAt,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    };
  },

  "team.role": async ({ params, body, user, db, now, audit }) => {
    if (params.id === user.id) throw conflict("Le Rav ne peut pas changer son propre rôle");
    const row = await activeUser(db, params.id);
    const updated =
      row.role === body.role
        ? row
        : await db
            .update(users)
            .set({ role: body.role, updatedAt: now })
            .where(eq(users.id, row.id))
            .returning()
            .get();
    if (!updated) throw notFound("Membre");
    if (row.role !== body.role) await audit(`role.update:${body.role}`, row.id);
    const periods = await db
      .select({ startsAt: relays.startsAt, endsAt: relays.endsAt })
      .from(relays)
      .where(eq(relays.userId, row.id))
      .all();
    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      isTeam: isTeam(updated.role, periods, now),
      createdAt: updated.createdAt,
    };
  },

  // ── Relais ────────────────────────────────────────────────

  "relays.list": async ({ db, now }) => {
    const rows = await relaysQuery(db).orderBy(desc(relays.startsAt)).all();
    return { relays: rows.map((r) => toRelay(r, now)) };
  },

  "relays.create": async ({ body, user, db, now, audit }) => {
    if (body.endsAt <= now) throw badRequest("Ce relais serait déjà terminé");
    await activeUser(db, body.userId);
    const id = uuidv7(now);
    await db.insert(relays).values({
      id,
      userId: body.userId,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      createdBy: user.id,
      createdAt: now,
    });
    await audit("relay.create", body.userId);
    const row = await relaysQuery(db).where(eq(relays.id, id)).get();
    if (!row) throw notFound("Relais");
    return toRelay(row, now);
  },

  "relays.delete": async ({ params, db, audit }) => {
    const row = await db.delete(relays).where(eq(relays.id, params.id)).returning().get();
    if (!row) throw notFound("Relais");
    await audit("relay.delete", row.userId);
    return { ok: true };
  },

  // ── Annuaire ──────────────────────────────────────────────

  "directory.list": async ({ query, user, db, now, audit }) => {
    const entries = await buildDirectory(db, now, user.row.lang, {
      q: query.q || undefined,
      onIsland: query.onIsland === undefined ? undefined : query.onIsland === "true",
    });
    await audit("directory.read");
    return { entries };
  },

  // ── Notes ─────────────────────────────────────────────────

  "directory.notes.list": async ({ params, db }) => {
    await activeUser(db, params.id);
    const rows = await db
      .select({ note: memberNotes, authorName: noteAuthor.name })
      .from(memberNotes)
      .innerJoin(noteAuthor, eq(noteAuthor.id, memberNotes.authorId))
      .where(eq(memberNotes.userId, params.id))
      .orderBy(desc(memberNotes.createdAt), desc(memberNotes.id))
      .all();
    return {
      notes: rows.map((r) => ({
        id: r.note.id,
        userId: r.note.userId,
        body: r.note.body,
        author: { id: r.note.authorId, name: r.authorName },
        createdAt: r.note.createdAt,
        updatedAt: r.note.updatedAt,
      })),
    };
  },

  "directory.notes.create": async ({ params, body, user, db, now, audit }) => {
    await activeUser(db, params.id);
    const id = uuidv7(now);
    await db.insert(memberNotes).values({
      id,
      userId: params.id,
      body: body.body,
      authorId: user.id,
      createdAt: now,
      updatedAt: now,
    });
    await audit("note.create", params.id);
    return loadNote(db, params.id, id);
  },

  "directory.notes.update": async ({ params, body, user, db, now, audit }) => {
    const note = await loadNote(db, params.id, params.noteId);
    if (!canEditNote(note, user)) throw forbidden("Seuls l'auteur et le Rav peuvent modifier cette note");
    await db.update(memberNotes).set({ body: body.body, updatedAt: now }).where(eq(memberNotes.id, note.id));
    await audit("note.update", params.id);
    return loadNote(db, params.id, note.id);
  },

  "directory.notes.delete": async ({ params, user, db, audit }) => {
    const note = await loadNote(db, params.id, params.noteId);
    if (!canEditNote(note, user)) throw forbidden("Seuls l'auteur et le Rav peuvent supprimer cette note");
    await db.delete(memberNotes).where(eq(memberNotes.id, note.id));
    await audit("note.delete", params.id);
    return { ok: true };
  },

  // ── Journal ───────────────────────────────────────────────

  "audit.list": async ({ db }) => {
    const rows = await db
      .select({ entry: auditLog, actorName: auditActor.name })
      .from(auditLog)
      .innerJoin(auditActor, eq(auditActor.id, auditLog.actorId))
      .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
      .limit(AUDIT_LIMIT)
      .all();
    return {
      entries: rows.map(({ entry, actorName }) => ({
        id: entry.id,
        actor: { id: entry.actorId, name: actorName },
        action: entry.action,
        target: entry.target,
        createdAt: entry.createdAt,
      })),
    };
  },
};
