import { type DirectoryEntry, RequestDetails, type YahrzeitInfo } from "@sbh/shared";
import { hebrewDate, nextYahrzeit } from "@sbh/shared/calendar";
import { and, eq, gte, isNull, lte, ne, sql } from "drizzle-orm";
import type { Db } from "../../db";
import { callResponses, calls, memberNotes, requests, users } from "../../db/schema";
import { isOnIsland } from "../../lib/users";

const DAY = 86_400_000;
export const ATTENDANCE_WINDOW = 90 * DAY;

/** Les fonctions du calendrier (Lot E) peuvent ne pas être encore livrées : on renvoie null. */
function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

/** Texte comparable : minuscules, sans accents. */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Yahrzeits connus d'un membre, tirés de ses demandes de Kaddish. Un par défunt. */
function yahrzeitsOf(
  rows: { details: unknown; yahrzeitHebrew: string | null; createdAt: number }[],
  lang: "fr" | "en",
  now: number,
): YahrzeitInfo[] {
  const byName = new Map<string, YahrzeitInfo>();
  // Les demandes les plus récentes l'emportent.
  for (const r of [...rows].sort((a, b) => b.createdAt - a.createdAt)) {
    const parsed = RequestDetails.safeParse(r.details);
    if (!parsed.success || parsed.data.type !== "kaddish") continue;
    const d = parsed.data;
    const key = fold(d.deceasedName.trim());
    if (byName.has(key)) continue;
    const death = d.dateOfDeath ?? null;
    const hebrew =
      r.yahrzeitHebrew ?? (death !== null ? safe(() => dayMonth(hebrewDate(death, lang).label)) : null);
    if (!hebrew && death === null) continue;
    byName.set(key, {
      deceasedName: d.deceasedName,
      hebrewDate: hebrew ?? "",
      nextAt: death !== null ? safe(() => nextYahrzeit(death, now)) : null,
    });
  }
  return [...byName.values()].sort(
    (a, b) => (a.nextAt ?? Number.MAX_SAFE_INTEGER) - (b.nextAt ?? Number.MAX_SAFE_INTEGER),
  );
}

/** "27 kislev 5787" → "27 kislev" : le yahrzeit revient chaque année. */
function dayMonth(label: string): string {
  return label.replace(/\s+\d{4}$/, "");
}

export async function buildDirectory(
  db: Db,
  now: number,
  lang: "fr" | "en",
  filter: { q?: string; onIsland?: boolean },
): Promise<DirectoryEntry[]> {
  const rows = await db
    .select()
    .from(users)
    .where(and(eq(users.directoryConsent, true), isNull(users.deletedAt)))
    .all();

  const q = filter.q ? fold(filter.q) : "";
  const visible = rows.filter((u) => {
    if (filter.onIsland !== undefined && isOnIsland(u, now) !== filter.onIsland) return false;
    if (!q) return true;
    return [u.name, u.phone ?? "", u.neighborhood ?? ""].some((s) => fold(s).includes(q));
  });
  if (visible.length === 0) return [];
  // Agrégats calculés pour tous les membres puis filtrés en JS : évite la limite de 100 paramètres de D1.
  // Assiduité : « je viens » à des appels non annulés des 90 derniers jours.
  const attendance = await db
    .select({ userId: callResponses.userId, n: sql<number>`count(*)` })
    .from(callResponses)
    .innerJoin(calls, eq(calls.id, callResponses.callId))
    .where(
      and(
        eq(callResponses.answer, "yes"),
        ne(calls.status, "cancelled"),
        gte(calls.startsAt, now - ATTENDANCE_WINDOW),
        lte(calls.startsAt, now),
      ),
    )
    .groupBy(callResponses.userId)
    .all();

  // Dernier « je viens » à un appel passé et non annulé.
  const lastYes = await db
    .select({ userId: callResponses.userId, at: sql<number>`max(${calls.startsAt})` })
    .from(callResponses)
    .innerJoin(calls, eq(calls.id, callResponses.callId))
    .where(and(eq(callResponses.answer, "yes"), ne(calls.status, "cancelled"), lte(calls.startsAt, now)))
    .groupBy(callResponses.userId)
    .all();

  const notes = await db
    .select({ userId: memberNotes.userId, n: sql<number>`count(*)` })
    .from(memberNotes)
    .groupBy(memberNotes.userId)
    .all();

  const kaddish = await db
    .select({
      requesterId: requests.requesterId,
      details: requests.details,
      yahrzeitHebrew: requests.yahrzeitHebrew,
      createdAt: requests.createdAt,
    })
    .from(requests)
    .where(eq(requests.type, "kaddish"))
    .all();

  const att = new Map(attendance.map((r) => [r.userId, Number(r.n)]));
  const last = new Map(lastYes.map((r) => [r.userId, r.at === null ? null : Number(r.at)]));
  const noteCount = new Map(notes.map((r) => [r.userId, Number(r.n)]));

  return visible
    .map((u) => ({
      user: { id: u.id, name: u.name },
      phone: u.phone,
      neighborhood: u.neighborhood,
      resident: u.resident,
      onIsland: isOnIsland(u, now),
      attendance90d: att.get(u.id) ?? 0,
      lastYesAt: last.get(u.id) ?? null,
      yahrzeits: yahrzeitsOf(
        kaddish.filter((k) => k.requesterId === u.id),
        lang,
        now,
      ),
      noteCount: noteCount.get(u.id) ?? 0,
    }))
    .sort((a, b) => a.user.name.localeCompare(b.user.name, lang));
}
