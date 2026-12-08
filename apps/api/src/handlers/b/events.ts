import type { Event, EventAnswer } from "@sbh/shared";
import { and, asc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../../db";
import { eventResponses, events } from "../../db/schema";
import type { Env } from "../../env";
import { badRequest, conflict, notFound } from "../../lib/errors";
import { uuidv7 } from "../../lib/ids";
import type { CurrentUser } from "../../lib/users";
import type { Handlers } from "../types";
import { audienceIds, loadNames, mediaUrl, ref, teamIds } from "./common";
import { eventIcs, pickLang } from "./ics";

type EventRow = typeof events.$inferSelect;
const DAY = 86_400_000;

export async function toEvents(db: Db, env: Env, rows: EventRow[], viewer: CurrentUser): Promise<Event[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const counts = await db
    .select({ eventId: eventResponses.eventId, answer: eventResponses.answer, n: sql<number>`count(*)` })
    .from(eventResponses)
    .where(inArray(eventResponses.eventId, ids))
    .groupBy(eventResponses.eventId, eventResponses.answer);
  const mine = await db
    .select({ eventId: eventResponses.eventId, answer: eventResponses.answer })
    .from(eventResponses)
    .where(and(inArray(eventResponses.eventId, ids), eq(eventResponses.userId, viewer.id)));
  const names = await loadNames(db, [...rows.map((r) => r.createdBy), ...rows.map((r) => r.dedicationBy)]);

  return rows.map((r) => {
    const c = { yes: 0, maybe: 0, no: 0 } as Record<EventAnswer, number>;
    for (const x of counts) if (x.eventId === r.id) c[x.answer] = Number(x.n);
    const isAuthor = r.dedicationBy !== null && r.dedicationBy === viewer.id;
    const canSee = r.dedicationStatus === "approved" || viewer.isTeam || isAuthor;
    const dedication =
      r.dedicationText && r.dedicationStatus && canSee
        ? {
            text: r.dedicationText,
            status: r.dedicationStatus,
            by: r.dedicationBy && (viewer.isTeam || isAuthor) ? ref(names, r.dedicationBy) : null,
          }
        : null;
    return {
      id: r.id,
      title: { fr: r.titleFr, en: r.titleEn },
      body: { fr: r.bodyFr, en: r.bodyEn },
      startsAt: r.startsAt,
      endsAt: r.endsAt,
      place: r.place,
      imageUrl: mediaUrl(env, r.imageKey),
      imageKey: r.imageKey,
      counts: c,
      myAnswer: mine.find((m) => m.eventId === r.id)?.answer ?? null,
      dedication,
      requestId: r.requestId,
      createdBy: ref(names, r.createdBy),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  });
}

async function findEvent(db: Db, id: string) {
  const row = await db
    .select()
    .from(events)
    .where(and(eq(events.id, id), isNull(events.deletedAt)))
    .get();
  if (!row) throw notFound("Événement");
  return row;
}

async function one(db: Db, env: Env, row: EventRow, viewer: CurrentUser) {
  return (await toEvents(db, env, [row], viewer))[0] as Event;
}

export const eventHandlers: Handlers = {
  "events.list": async ({ query, user, db, env, now }) => {
    // Un événement reste « à venir » tant qu'il n'est pas fini (fin, ou début s'il n'a pas de fin).
    const from = user.isTeam && query.pastDays ? now - query.pastDays * DAY : now;
    const rows = await db
      .select()
      .from(events)
      .where(and(isNull(events.deletedAt), or(gte(events.startsAt, from), gte(events.endsAt, from))))
      .orderBy(asc(events.startsAt));
    return { events: await toEvents(db, env, rows, user) };
  },

  "events.get": async ({ params, user, db, env }) => one(db, env, await findEvent(db, params.id), user),

  "events.ics": async ({ params, db, env, c }) => {
    const row = await findEvent(db, params.id);
    const lang = pickLang(c.req.header("accept-language"));
    const ics = eventIcs(row, lang, env.PUBLIC_URL);
    return new Response(ics, {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `attachment; filename="event-${row.id}.ics"`,
        "cache-control": "no-cache",
      },
    });
  },

  "events.create": async ({ body, user, db, env, now, notify, audit }) => {
    const row = await db
      .insert(events)
      .values({
        id: uuidv7(now),
        titleFr: body.title.fr,
        titleEn: body.title.en,
        bodyFr: body.body.fr,
        bodyEn: body.body.en,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
        place: body.place,
        imageKey: body.imageKey,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();
    await audit("event.create", row.id);
    if (body.notify) {
      const ids = (await audienceIds(db, "all", now)).filter((id) => id !== user.id);
      await notify.send(
        ids,
        {
          title: { fr: "Nouvel événement", en: "New event" },
          body: body.title,
          data: { kind: "event", id: row.id },
        },
        { dedupeKey: `event-new:${row.id}` },
      );
    }
    return one(db, env, row, user);
  },

  "events.update": async ({ params, body: parsed, user, db, env, now, audit, c }) => {
    const cur = await findEvent(db, params.id);
    // UpdateEvent = EventFields.partial() : zod 4 remplit les champs absents avec leurs valeurs par défaut
    // de création (body vide, endsAt null…). On ne garde que les clés vraiment envoyées.
    const sent = new Set(Object.keys((await c.req.json()) as object));
    const body = Object.fromEntries(Object.entries(parsed).filter(([k]) => sent.has(k))) as typeof parsed;
    const startsAt = body.startsAt ?? cur.startsAt;
    const endsAt = body.endsAt !== undefined ? body.endsAt : cur.endsAt;
    if (endsAt !== null && endsAt < startsAt) throw badRequest("La fin doit suivre le début");
    const row = await db
      .update(events)
      .set({
        ...(body.title && { titleFr: body.title.fr, titleEn: body.title.en }),
        ...(body.body && { bodyFr: body.body.fr, bodyEn: body.body.en }),
        startsAt,
        endsAt,
        ...(body.place !== undefined && { place: body.place }),
        ...(body.imageKey !== undefined && { imageKey: body.imageKey }),
        updatedAt: now,
      })
      .where(eq(events.id, cur.id))
      .returning()
      .get();
    await audit("event.update", cur.id);
    return one(db, env, row as EventRow, user);
  },

  "events.delete": async ({ params, db, now, audit }) => {
    const cur = await findEvent(db, params.id);
    await db.update(events).set({ deletedAt: now, updatedAt: now }).where(eq(events.id, cur.id));
    await audit("event.delete", cur.id);
    return { ok: true as const };
  },

  "events.respond": async ({ params, body, user, db, env, now }) => {
    const cur = await findEvent(db, params.id);
    await db
      .insert(eventResponses)
      .values({ eventId: cur.id, userId: user.id, answer: body.answer, respondedAt: now })
      .onConflictDoUpdate({
        target: [eventResponses.eventId, eventResponses.userId],
        set: { answer: body.answer, respondedAt: now },
      });
    return one(db, env, cur, user);
  },

  "events.dedication.propose": async ({ params, body, user, db, env, now, notify }) => {
    const cur = await findEvent(db, params.id);
    if (cur.dedicationText && cur.dedicationBy !== user.id) throw conflict("Ce Kiddouch a déjà une dédicace");
    if (cur.dedicationStatus === "approved") throw conflict("Dédicace déjà validée");
    // Mise à jour conditionnelle : deux propositions simultanées ne s'écrasent pas.
    const row = await db
      .update(events)
      .set({ dedicationText: body.text, dedicationStatus: "pending", dedicationBy: user.id, updatedAt: now })
      .where(
        and(
          eq(events.id, cur.id),
          or(
            isNull(events.dedicationText),
            and(eq(events.dedicationBy, user.id), eq(events.dedicationStatus, "pending")),
          ),
        ),
      )
      .returning()
      .get();
    if (!row) throw conflict("Ce Kiddouch a déjà une dédicace");
    const team = (await teamIds(db, now)).filter((id) => id !== user.id);
    await notify.send(team, {
      title: { fr: "Dédicace de Kiddouch à valider", en: "Kiddush dedication to review" },
      body: { fr: body.text, en: body.text },
      data: { kind: "event", id: cur.id },
    });
    return one(db, env, row, user);
  },

  "events.dedication.review": async ({ params, body, user, db, env, now, audit }) => {
    const cur = await findEvent(db, params.id);
    if (!cur.dedicationText) throw notFound("Dédicace");
    const row = await db
      .update(events)
      .set(
        body.approve
          ? { dedicationStatus: "approved", updatedAt: now }
          : { dedicationText: null, dedicationStatus: null, dedicationBy: null, updatedAt: now },
      )
      // Seule la version relue est validée : si l'auteur l'a modifiée entre-temps, 409.
      .where(
        and(
          eq(events.id, cur.id),
          eq(events.dedicationText, cur.dedicationText),
          eq(events.dedicationStatus, cur.dedicationStatus ?? "pending"),
        ),
      )
      .returning()
      .get();
    if (!row) throw conflict("La dédicace a changé, rechargez l'événement");
    await audit(body.approve ? "dedication.approve" : "dedication.remove", cur.id);
    return one(db, env, row, user);
  },
};
