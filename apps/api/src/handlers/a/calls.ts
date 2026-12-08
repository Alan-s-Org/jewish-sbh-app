import { type Call, type CreateCall, type I18nText, MINYAN_SIZE } from "@sbh/shared";
import { and, asc, eq, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import type { Db } from "../../db";
import { callResponses, calls, users } from "../../db/schema";
import { badRequest, conflict, notFound } from "../../lib/errors";
import { uuidv7 } from "../../lib/ids";
import { type CurrentUser, isOnIsland } from "../../lib/users";
import type { Notifier } from "../../notify";
import type { Handlers } from "../types";
import { audienceIds } from "./presence";

type CallRow = typeof calls.$inferSelect;

/** Un appel reste dans la liste et ouvert aux réponses jusqu'à 1 h après son heure. */
export const CALL_GRACE_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = "America/St_Barthelemy";

const PRAYERS: Record<Exclude<CallRow["prayer"], "other">, I18nText> = {
  shacharit: { fr: "Cha'harit", en: "Shacharit" },
  mincha: { fr: "Min'ha", en: "Mincha" },
  maariv: { fr: "Arvit", en: "Maariv" },
  mincha_maariv: { fr: "Min'ha et Arvit", en: "Mincha & Maariv" },
};

function prayerName(row: Pick<CallRow, "prayer" | "prayerLabel">): I18nText {
  if (row.prayer === "other") {
    const l = row.prayerLabel ?? "";
    return { fr: l, en: l };
  }
  return PRAYERS[row.prayer];
}

function timeOf(ms: number, lang: "fr" | "en"): string {
  return new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-US", {
    timeZone: TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(ms);
}

/** Construit la réponse `Call` pour un ou plusieurs appels, avec les réponses et les prénoms. */
export async function toCalls(db: Db, rows: CallRow[], viewerId: string): Promise<Call[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const responses = await db
    .select({
      callId: callResponses.callId,
      userId: callResponses.userId,
      answer: callResponses.answer,
      respondedAt: callResponses.respondedAt,
      name: users.name,
    })
    .from(callResponses)
    .innerJoin(users, eq(users.id, callResponses.userId))
    .where(inArray(callResponses.callId, ids))
    .orderBy(asc(callResponses.respondedAt), asc(callResponses.userId));
  const creatorIds = [...new Set(rows.map((r) => r.createdBy))];
  const creators = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, creatorIds));
  const creatorName = new Map(creators.map((u) => [u.id, u.name]));

  return rows.map((r) => {
    const mine = responses.filter((x) => x.callId === r.id);
    const yes = mine.filter((x) => x.answer === "yes");
    return {
      id: r.id,
      prayer: r.prayer,
      prayerLabel: r.prayerLabel,
      startsAt: r.startsAt,
      place: r.place,
      note: r.note,
      kaddish: r.kaddish,
      status: r.status,
      createdBy: { id: r.createdBy, name: creatorName.get(r.createdBy) ?? "" },
      requestId: r.requestId,
      yesCount: yes.length,
      noCount: mine.length - yes.length,
      attendees: yes.map((x) => ({ id: x.userId, name: x.name })),
      myAnswer: mine.find((x) => x.userId === viewerId)?.answer ?? null,
      confirmedAt: r.confirmedAt,
      createdAt: r.createdAt,
    };
  });
}

export async function toCall(db: Db, row: CallRow, viewerId: string): Promise<Call> {
  return (await toCalls(db, [row], viewerId))[0] as Call;
}

async function getRow(db: Db, id: string): Promise<CallRow> {
  const row = await db.select().from(calls).where(eq(calls.id, id)).get();
  if (!row) throw notFound("Appel");
  return row;
}

/**
 * Crée un appel et notifie son audience (sauf l'auteur).
 * Exporté pour le Lot B (une demande au Rav acceptée devient un appel prérempli).
 */
export async function createCall(
  db: Db,
  notify: Notifier,
  input: CreateCall,
  author: Pick<CurrentUser, "id">,
  now: number,
  requestId: string | null = null,
): Promise<CallRow> {
  const row = await db
    .insert(calls)
    .values({
      id: uuidv7(now),
      prayer: input.prayer,
      prayerLabel: input.prayer === "other" ? (input.prayerLabel ?? null) : null,
      startsAt: input.startsAt,
      place: input.place,
      note: input.note,
      kaddish: input.kaddish,
      audience: input.audience,
      requestId,
      createdBy: author.id,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();

  const to = (await audienceIds(db, input.audience, now)).filter((id) => id !== author.id);
  if (to.length > 0) {
    const p = prayerName(row);
    await notify.send(
      to,
      {
        title: {
          fr: row.kaddish ? `Minyane pour un Kaddish : ${p.fr}` : `Minyane : ${p.fr}`,
          en: row.kaddish ? `Minyan for a Kaddish: ${p.en}` : `Minyan: ${p.en}`,
        },
        body: {
          fr: `${timeOf(row.startsAt, "fr")}, ${row.place}. Vous venez ?`,
          en: `${timeOf(row.startsAt, "en")}, ${row.place}. Are you coming?`,
        },
        data: { kind: "call", id: row.id },
      },
      { dedupeKey: `call-created:${row.id}` },
    );
  }
  return row;
}

async function yesIds(db: Db, callId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: callResponses.userId })
    .from(callResponses)
    .where(and(eq(callResponses.callId, callId), eq(callResponses.answer, "yes")));
  return rows.map((r) => r.userId);
}

export const callHandlers: Handlers = {
  "calls.list": async ({ user, db, now }) => {
    const rows = await db
      .select()
      .from(calls)
      .where(and(ne(calls.status, "cancelled"), gte(calls.startsAt, now - CALL_GRACE_MS)))
      .orderBy(asc(calls.startsAt));
    return { calls: await toCalls(db, rows, user.id) };
  },

  "calls.get": async ({ params, user, db }) => toCall(db, await getRow(db, params.id), user.id),

  "calls.create": async ({ body, user, db, notify, now, audit }) => {
    if (body.startsAt < now - CALL_GRACE_MS) throw badRequest("L'heure de l'appel est déjà passée");
    const row = await createCall(db, notify, body, user, now);
    await audit("call.create", row.id);
    return toCall(db, row, user.id);
  },

  "calls.cancel": async ({ params, body, user, db, notify, now, audit }) => {
    const row = await db
      .update(calls)
      .set({ status: "cancelled", cancelReason: body.reason || null, updatedAt: now })
      .where(and(eq(calls.id, params.id), ne(calls.status, "cancelled")))
      .returning()
      .get();
    if (!row) {
      await getRow(db, params.id); // 404 si l'appel n'existe pas
      throw conflict("Cet appel est déjà annulé");
    }
    await audit("call.cancel", row.id);
    const to = (await yesIds(db, row.id)).filter((id) => id !== user.id);
    if (to.length > 0) {
      const p = prayerName(row);
      const reason = row.cancelReason ? ` ${row.cancelReason}` : "";
      await notify.send(
        to,
        {
          title: { fr: `Minyane annulé : ${p.fr}`, en: `Minyan cancelled: ${p.en}` },
          body: {
            fr: `${timeOf(row.startsAt, "fr")}, ${row.place}.${reason}`,
            en: `${timeOf(row.startsAt, "en")}, ${row.place}.${reason}`,
          },
          data: { kind: "call", id: row.id },
        },
        { dedupeKey: `call-cancelled:${row.id}` },
      );
    }
    return toCall(db, row, user.id);
  },

  /**
   * La réponse et le passage à « confirmé » partent dans un seul batch D1 (une transaction).
   * L'UPDATE conditionnel `status = 'open'` ne peut réussir qu'une fois : seule la requête
   * dont l'UPDATE renvoie une ligne envoie la notification « confirmé ».
   */
  "calls.respond": async ({ params, body, user, db, notify, now }) => {
    const current = await getRow(db, params.id);
    if (current.status === "cancelled") throw conflict("Cet appel est annulé");
    if (current.startsAt < now - CALL_GRACE_MS) throw conflict("Cet appel est passé");

    // L'écriture de la réponse ne se fait que si l'appel n'a pas été annulé entre-temps
    // (INSERT … SELECT conditionnel, dans le même batch que la confirmation).
    const [written, confirmed] = await db.batch([
      db
        .insert(callResponses)
        .select(
          db
            .select({
              callId: calls.id,
              userId: sql<string>`${user.id}`.as("user_id"),
              answer: sql<"yes" | "no">`${body.answer}`.as("answer"),
              respondedAt: sql<number>`${now}`.as("responded_at"),
            })
            .from(calls)
            .where(and(eq(calls.id, params.id), ne(calls.status, "cancelled"))),
        )
        .onConflictDoUpdate({
          target: [callResponses.callId, callResponses.userId],
          set: { answer: body.answer, respondedAt: now },
          // Garder l'ordre d'arrivée si la réponse ne change pas.
          setWhere: sql`${callResponses.answer} <> excluded.answer`,
        })
        .returning({ callId: callResponses.callId }),
      db
        .update(calls)
        .set({ status: "confirmed", confirmedAt: now, updatedAt: now })
        .where(
          and(
            eq(calls.id, params.id),
            eq(calls.status, "open"),
            sql`(select count(*) from ${callResponses} where ${callResponses.callId} = ${params.id} and ${callResponses.answer} = 'yes') >= ${MINYAN_SIZE}`,
          ),
        )
        .returning(),
    ]);

    const row = confirmed[0] ?? (await getRow(db, params.id));
    // Rien d'écrit et appel annulé : l'annulation est passée avant la réponse.
    if (written.length === 0 && row.status === "cancelled") throw conflict("Cet appel est annulé");
    if (confirmed[0]) {
      const to = [...new Set([...(await yesIds(db, row.id)), row.createdBy])];
      const p = prayerName(row);
      await notify.send(
        to,
        {
          title: { fr: `Minyane confirmé : ${p.fr}`, en: `Minyan confirmed: ${p.en}` },
          body: {
            fr: `${MINYAN_SIZE} personnes viennent. ${timeOf(row.startsAt, "fr")}, ${row.place}.`,
            en: `${MINYAN_SIZE} people are coming. ${timeOf(row.startsAt, "en")}, ${row.place}.`,
          },
          data: { kind: "call", id: row.id },
        },
        { dedupeKey: `call-confirmed:${row.id}` },
      );
    }
    return toCall(db, row, user.id);
  },

  /** Qui appeler : membres de l'annuaire, sur l'île, sans réponse, les plus assidus d'abord. */
  "calls.suggestions": async ({ params, user, db, now }) => {
    await getRow(db, params.id);
    const candidates = await db
      .select()
      .from(users)
      .where(and(isNull(users.deletedAt), eq(users.directoryConsent, true), ne(users.id, user.id)));
    const answered = new Set(
      (
        await db
          .select({ userId: callResponses.userId })
          .from(callResponses)
          .where(eq(callResponses.callId, params.id))
      ).map((r) => r.userId),
    );
    const pool = candidates.filter((u) => !answered.has(u.id) && isOnIsland(u, now));
    if (pool.length === 0) return { suggestions: [] };

    const stats = await db
      .select({
        userId: callResponses.userId,
        n: sql<number>`count(*)`,
        last: sql<number>`max(${calls.startsAt})`,
      })
      .from(callResponses)
      .innerJoin(calls, eq(calls.id, callResponses.callId))
      .where(
        and(
          inArray(
            callResponses.userId,
            pool.map((u) => u.id),
          ),
          eq(callResponses.answer, "yes"),
          ne(calls.status, "cancelled"),
          gte(calls.startsAt, now - 90 * DAY_MS),
          lte(calls.startsAt, now),
        ),
      )
      .groupBy(callResponses.userId);
    const byUser = new Map(stats.map((s) => [s.userId, s]));

    const suggestions = pool.map((u) => ({
      user: { id: u.id, name: u.name },
      phone: u.phone,
      yesCount90d: Number(byUser.get(u.id)?.n ?? 0),
      lastYesAt: byUser.get(u.id)?.last ?? null,
    }));
    suggestions.sort(
      (a, b) =>
        b.yesCount90d - a.yesCount90d ||
        (b.lastYesAt ?? 0) - (a.lastYesAt ?? 0) ||
        a.user.name.localeCompare(b.user.name),
    );
    return { suggestions };
  },

  /** Arrivées prévues dans les 14 jours. Le téléphone n'est montré qu'avec l'accord pour l'annuaire. */
  "arrivals.list": async ({ db, now }) => {
    const rows = await db
      .select()
      .from(users)
      .where(and(isNull(users.deletedAt), gte(users.arrivalAt, now), lte(users.arrivalAt, now + 14 * DAY_MS)))
      .orderBy(asc(users.arrivalAt));
    return {
      arrivals: rows.map((u) => ({
        user: { id: u.id, name: u.name, phone: u.directoryConsent ? u.phone : null },
        arrivalAt: u.arrivalAt as number,
        departureAt: u.departureAt,
      })),
    };
  },
};
