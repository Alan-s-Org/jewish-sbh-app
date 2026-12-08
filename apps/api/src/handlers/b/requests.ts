import { type RavRequest, RequestDetails } from "@sbh/shared";
import { hebrewDate, NotImplementedError } from "@sbh/shared/calendar";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "../../db";
import { calls, events, requests, users } from "../../db/schema";
import { conflict, forbidden, notFound } from "../../lib/errors";
import { uuidv7 } from "../../lib/ids";
import type { CurrentUser } from "../../lib/users";
import type { Handlers } from "../types";
import { audienceIds, loadNames, ref, teamIds } from "./common";

type RequestRow = typeof requests.$inferSelect;

async function toRequests(db: Db, rows: RequestRow[], viewer: CurrentUser): Promise<RavRequest[]> {
  const names = await loadNames(db, [...rows.map((r) => r.requesterId), ...rows.map((r) => r.handledBy)]);
  const phones = new Map<string, string | null>();
  if (viewer.isTeam && rows.length > 0) {
    const ids = [...new Set(rows.map((r) => r.requesterId))];
    const found = await db
      .select({ id: users.id, phone: users.phone })
      .from(users)
      .where(inArray(users.id, ids));
    for (const u of found) phones.set(u.id, u.phone);
  }
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    details: RequestDetails.parse(r.details),
    message: r.message,
    preferredAt: r.preferredAt,
    status: r.status,
    reply: r.reply,
    requester: ref(names, r.requesterId),
    requesterPhone: viewer.isTeam ? (phones.get(r.requesterId) ?? null) : null,
    handledBy: r.handledBy ? ref(names, r.handledBy) : null,
    linked: r.linkedKind && r.linkedId ? { kind: r.linkedKind, id: r.linkedId } : null,
    yahrzeitHebrew: r.yahrzeitHebrew,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

async function toRequest(db: Db, row: RequestRow, viewer: CurrentUser) {
  return (await toRequests(db, [row], viewer))[0] as RavRequest;
}

/** Une demande visible par `viewer` : la sienne, ou n'importe laquelle pour l'équipe. */
async function findRequest(db: Db, id: string, viewer: CurrentUser) {
  const row = await db.select().from(requests).where(eq(requests.id, id)).get();
  // 404 plutôt que 403 : un membre n'apprend pas qu'une demande d'un autre existe.
  if (!row || (!viewer.isTeam && row.requesterId !== viewer.id)) throw notFound("Demande");
  return row;
}

/**
 * Date hébraïque d'un décès, ex. "12 Kislev", pour proposer le Kaddish du yahrzeit l'année suivante.
 * Le décès est stocké à minuit UTC du jour civil : on prend midi pour rester sur ce jour à Gustavia.
 * Tant que le calendrier (Lot E) n'est pas livré, renvoie null.
 */
export function yahrzeitLabel(dateOfDeath: number): string | null {
  try {
    const d = hebrewDate(dateOfDeath + 12 * 3600_000, "en");
    return `${d.day} ${d.month}`;
  } catch (e) {
    if (e instanceof NotImplementedError) return null;
    throw e;
  }
}

const requestPushTitle = { fr: "Nouvelle demande au Rav", en: "New request to the Rabbi" };
const TYPE_LABEL: Record<RavRequest["type"], { fr: string; en: string }> = {
  kaddish: { fr: "Kaddish", en: "Kaddish" },
  minyan: { fr: "Minyane", en: "Minyan" },
  refuah: { fr: "Prière pour un malade", en: "Prayer for the sick" },
  kashering: { fr: "Cachérisation", en: "Kashering" },
  study: { fr: "Cours", en: "Study" },
  other: { fr: "Autre demande", en: "Other request" },
};

export const requestHandlers: Handlers = {
  "requests.list": async ({ query, user, db }) => {
    if (query.scope === "inbox" && !user.isTeam) throw forbidden("Boîte réservée à l'équipe");
    const conds = [];
    if (query.scope !== "inbox") conds.push(eq(requests.requesterId, user.id));
    if (query.status) conds.push(eq(requests.status, query.status));
    const rows = await db
      .select()
      .from(requests)
      .where(and(...conds))
      .orderBy(desc(requests.createdAt));
    return { requests: await toRequests(db, rows, user) };
  },

  "requests.get": async ({ params, user, db }) => toRequest(db, await findRequest(db, params.id, user), user),

  "requests.create": async ({ body, user, db, now, notify }) => {
    const row = await db
      .insert(requests)
      .values({
        id: uuidv7(now),
        type: body.details.type,
        details: body.details,
        message: body.message,
        preferredAt: body.preferredAt,
        requesterId: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();
    const team = (await teamIds(db, now)).filter((id) => id !== user.id);
    const label = TYPE_LABEL[row.type];
    await notify.send(
      team,
      { title: requestPushTitle, body: label, data: { kind: "request", id: row.id } },
      { dedupeKey: `request-new:${row.id}` },
    );
    return toRequest(db, row, user);
  },

  "requests.accept": async ({ params, body, user, db, now, notify, audit }) => {
    const current = await findRequest(db, params.id, user);
    if (current.status !== "pending") throw conflict("Demande déjà traitée");
    const details = RequestDetails.parse(current.details);
    const linkedId = body.as === "reply" ? null : uuidv7(now);
    const linkedKind = body.as === "reply" ? null : body.as;
    const yahrzeitHebrew =
      details.type === "kaddish" && details.occasion === "yahrzeit" && details.dateOfDeath != null
        ? yahrzeitLabel(details.dateOfDeath)
        : null;

    const claim = db
      .update(requests)
      .set({
        status: "accepted",
        reply: body.reply ?? null,
        handledBy: user.id,
        linkedKind,
        linkedId,
        yahrzeitHebrew,
        updatedAt: now,
      })
      .where(and(eq(requests.id, current.id), eq(requests.status, "pending")))
      .returning();

    // La réservation de la demande et la création de l'appel ou de l'événement partent dans un seul
    // batch D1 (une transaction) : si l'insertion échoue, la demande reste en attente.
    let claimed: RequestRow | undefined;
    if (body.as === "call" && linkedId) {
      const c = body.call;
      const [rows] = await db.batch([
        claim,
        db.insert(calls).values({
          id: linkedId,
          prayer: c.prayer,
          prayerLabel: c.prayerLabel ?? null,
          startsAt: c.startsAt,
          place: c.place,
          note: c.note,
          kaddish: c.kaddish || details.type === "kaddish",
          audience: c.audience,
          requestId: current.id,
          createdBy: user.id,
          createdAt: now,
          updatedAt: now,
        }),
      ]);
      claimed = rows[0];
      // Acceptation concurrente perdue : on retire l'appel créé dans le même batch, sans notifier.
      if (!claimed) await db.delete(calls).where(eq(calls.id, linkedId));
    } else if (body.as === "event" && linkedId) {
      const e = body.event;
      const [rows] = await db.batch([
        claim,
        db.insert(events).values({
          id: linkedId,
          titleFr: e.title.fr,
          titleEn: e.title.en,
          bodyFr: e.body.fr,
          bodyEn: e.body.en,
          startsAt: e.startsAt,
          endsAt: e.endsAt,
          place: e.place,
          imageKey: e.imageKey,
          requestId: current.id,
          createdBy: user.id,
          createdAt: now,
          updatedAt: now,
        }),
      ]);
      claimed = rows[0];
      if (!claimed) await db.delete(events).where(eq(events.id, linkedId));
    } else {
      claimed = (await claim)[0];
    }
    if (!claimed) throw conflict("Demande déjà traitée");

    if (body.as === "call" && linkedId) {
      await audit("call.create", linkedId);
      const ids = (await audienceIds(db, body.call.audience, now)).filter((id) => id !== user.id);
      await notify.send(
        ids,
        {
          title: { fr: "Appel au minyane", en: "Minyan call" },
          body: { fr: body.call.place, en: body.call.place },
          data: { kind: "call", id: linkedId },
        },
        { dedupeKey: `call-new:${linkedId}` },
      );
    } else if (body.as === "event" && linkedId) {
      await audit("event.create", linkedId);
      if (body.event.notify) {
        const ids = (await audienceIds(db, "all", now)).filter((id) => id !== user.id);
        await notify.send(
          ids,
          {
            title: { fr: "Nouvel événement", en: "New event" },
            body: body.event.title,
            data: { kind: "event", id: linkedId },
          },
          { dedupeKey: `event-new:${linkedId}` },
        );
      }
    }

    await audit("request.accept", current.id);
    await notify.send(
      [current.requesterId],
      {
        title: { fr: "Votre demande est acceptée", en: "Your request was accepted" },
        body: body.reply ? { fr: body.reply, en: body.reply } : TYPE_LABEL[current.type],
        data: { kind: "request", id: current.id },
      },
      { dedupeKey: `request-handled:${current.id}` },
    );
    const linked = linkedKind && linkedId ? { kind: linkedKind, id: linkedId } : null;
    return { request: await toRequest(db, claimed, user), linked };
  },

  "requests.decline": async ({ params, body, user, db, now, notify, audit }) => {
    const current = await findRequest(db, params.id, user);
    if (current.status !== "pending") throw conflict("Demande déjà traitée");
    const row = await db
      .update(requests)
      .set({ status: "declined", reply: body.reply, handledBy: user.id, updatedAt: now })
      .where(and(eq(requests.id, current.id), eq(requests.status, "pending")))
      .returning()
      .get();
    if (!row) throw conflict("Demande déjà traitée");
    await audit("request.decline", current.id);
    await notify.send(
      [current.requesterId],
      {
        title: { fr: "Réponse à votre demande", en: "Reply to your request" },
        body: { fr: body.reply, en: body.reply },
        data: { kind: "request", id: current.id },
      },
      { dedupeKey: `request-handled:${current.id}` },
    );
    return toRequest(db, row, user);
  },
};
