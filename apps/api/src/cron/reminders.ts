/**
 * Rappels automatiques lancés par le cron (toutes les 15 minutes). Lot C.
 * Chaque rappel passe par isDue (règle de silence) et par une clé de dédoublonnage dans notification_log :
 * deux passages du cron, même simultanés, n'envoient qu'une fois.
 */
import { MINYAN_SIZE } from "@sbh/shared";
import { shabbatTimes } from "@sbh/shared/calendar";
import { and, eq, gt, inArray, isNull, lte } from "drizzle-orm";
import type { CronCtx } from "../cron";
import { callResponses, calls, eventResponses, events, notificationLog, users } from "../db/schema";
import { callReminder, eventReminder, fridayReminder } from "../handlers/c/messages";
import { DAY, HOUR, localParts, localToInstant, MINUTE } from "../handlers/c/time";
import { isOnIsland } from "../lib/users";
import { calendarQuiet, isDue, type QuietCheck } from "./quiet";

export interface ReminderOptions {
  isQuiet?: QuietCheck;
  /** Heure d'allumage du vendredi ; par défaut shabbatTimes du Lot E (null si indisponible). */
  candleLighting?: (friday: number) => number | null;
}

/** Relance : 30 min avant le début. */
export const CALL_REMINDER_BEFORE = 30 * MINUTE;
/** Pas de relance si l'appel a été lancé moins de 45 min avant son début : la notification de lancement suffit. */
const CALL_MIN_LEAD = 45 * MINUTE;
const CALL_MAX_ADVANCE = 2 * HOUR;

export const EVENT_REMINDER_BEFORE = DAY;
const EVENT_MAX_ADVANCE = DAY;
const EVENT_DEADLINE_BEFORE = 2 * HOUR;

/** Membres actifs, pour choisir ceux qui sont sur l'île. La communauté est petite : une seule requête. */
async function activeUsers(ctx: CronCtx) {
  return ctx.db
    .select({
      id: users.id,
      resident: users.resident,
      onIslandUntil: users.onIslandUntil,
      arrivalAt: users.arrivalAt,
      departureAt: users.departureAt,
    })
    .from(users)
    .where(isNull(users.deletedAt));
}

async function isLogged(ctx: CronCtx, key: string) {
  const row = await ctx.db.select().from(notificationLog).where(eq(notificationLog.key, key)).get();
  return row !== undefined;
}

/** Relance 30 minutes avant un appel ouvert qui n'a pas encore ses 10 « je viens ». */
export async function remindIncompleteCalls(ctx: CronCtx, opts: ReminderOptions = {}) {
  const isQuiet = opts.isQuiet ?? calendarQuiet;
  const { now } = ctx;
  const pending = await ctx.db
    .select()
    .from(calls)
    .where(
      and(
        eq(calls.status, "open"),
        isNull(calls.remindedAt),
        gt(calls.startsAt, now),
        lte(calls.startsAt, now + CALL_REMINDER_BEFORE + CALL_MAX_ADVANCE),
      ),
    );
  if (pending.length === 0) return;

  let people: Awaited<ReturnType<typeof activeUsers>> | null = null;
  for (const call of pending) {
    const target = call.startsAt - CALL_REMINDER_BEFORE;
    if (call.createdAt > call.startsAt - CALL_MIN_LEAD) continue;
    const slot = { target, deadline: call.startsAt - 5 * MINUTE, maxAdvance: CALL_MAX_ADVANCE };
    if (!isDue(now, slot, isQuiet)) continue;

    const answers = await ctx.db
      .select({ userId: callResponses.userId, answer: callResponses.answer })
      .from(callResponses)
      .where(eq(callResponses.callId, call.id));
    const yes = answers.filter((a) => a.answer === "yes").length;
    if (yes >= MINYAN_SIZE) continue;

    people ??= await activeUsers(ctx);
    const answered = new Set(answers.map((a) => a.userId));
    const recipients = people
      .filter((u) => !answered.has(u.id) && (call.audience === "all" || isOnIsland(u, now)))
      .map((u) => u.id);

    const dedupeKey = `call-reminder:${call.id}`;
    await ctx.notify.send(recipients, callReminder({ ...call, missing: MINYAN_SIZE - yes }), { dedupeKey });
    // Clé libérée après un échec complet : remindedAt reste vide pour que le prochain passage réessaie.
    if (await isLogged(ctx, dedupeKey)) {
      await ctx.db.update(calls).set({ remindedAt: now }).where(eq(calls.id, call.id));
    }
  }
}

/** Rappel la veille d'un événement à ceux qui ont répondu Oui ou Peut-être. */
export async function remindUpcomingEvents(ctx: CronCtx, opts: ReminderOptions = {}) {
  const isQuiet = opts.isQuiet ?? calendarQuiet;
  const { now } = ctx;
  const upcoming = await ctx.db
    .select()
    .from(events)
    .where(
      and(
        isNull(events.deletedAt),
        gt(events.startsAt, now),
        lte(events.startsAt, now + EVENT_REMINDER_BEFORE + EVENT_MAX_ADVANCE),
      ),
    );

  for (const event of upcoming) {
    const target = event.startsAt - EVENT_REMINDER_BEFORE;
    // Un événement créé moins de 24 h à l'avance n'a pas de « veille ».
    if (event.createdAt > target) continue;
    const slot = { target, deadline: event.startsAt - EVENT_DEADLINE_BEFORE, maxAdvance: EVENT_MAX_ADVANCE };
    if (!isDue(now, slot, isQuiet)) continue;

    const rows = await ctx.db
      .select({ userId: eventResponses.userId })
      .from(eventResponses)
      .innerJoin(users, eq(users.id, eventResponses.userId))
      .where(
        and(
          eq(eventResponses.eventId, event.id),
          inArray(eventResponses.answer, ["yes", "maybe"]),
          isNull(users.deletedAt),
        ),
      );
    // La clé inclut l'heure : si l'événement est déplacé, le nouveau rappel part.
    await ctx.notify.send(
      rows.map((r) => r.userId),
      eventReminder(event, now),
      { dedupeKey: `event-eve:${event.id}:${event.startsAt}` },
    );
  }
}

export const FRIDAY_HOUR = 12;
const FRIDAY_DEADLINE_HOUR = 16;

function defaultCandleLighting(friday: number): number | null {
  try {
    return shabbatTimes(friday).candleLighting;
  } catch {
    return null;
  }
}

/** Rappel du vendredi vers midi (heure de St Barth) aux membres sur l'île. */
export async function remindFriday(ctx: CronCtx, opts: ReminderOptions = {}) {
  const isQuiet = opts.isQuiet ?? calendarQuiet;
  const { now } = ctx;
  const today = localParts(now);
  // Jeudi : le rappel peut partir en avance si le vendredi midi tombe pendant une fête.
  if (today.weekday !== 4 && today.weekday !== 5) return;
  const friday = today.weekday === 5 ? today.date : localParts(now + DAY).date;
  const target = localToInstant(friday, FRIDAY_HOUR, 0);
  const slot = { target, deadline: localToInstant(friday, FRIDAY_DEADLINE_HOUR, 0), maxAdvance: DAY };
  if (!isDue(now, slot, isQuiet)) return;

  const recipients = (await activeUsers(ctx)).filter((u) => isOnIsland(u, now)).map((u) => u.id);
  const candle = (opts.candleLighting ?? defaultCandleLighting)(target);
  await ctx.notify.send(recipients, fridayReminder(candle, now, target), { dedupeKey: `friday:${friday}` });
}
