import { env } from "cloudflare:workers";
import { isQuietPeriod } from "@sbh/shared/calendar";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { type CronCtx, cronTasks } from "../src/cron";
import { isDue, type QuietCheck } from "../src/cron/quiet";
import { remindFriday, remindIncompleteCalls, remindUpcomingEvents } from "../src/cron/reminders";
import { getDb } from "../src/db";
import {
  callResponses,
  calls,
  devices,
  eventResponses,
  events,
  notificationLog,
  users,
} from "../src/db/schema";
import { formatTime, localParts, localToInstant, MINUTE } from "../src/handlers/c/time";
import { LogTransport, PushNotifier, type PushTransport } from "../src/notify/fcm";

const db = getDb(env.DB);

/** Heure locale de St Barth (UTC−4). */
const at = (date: string, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return localToInstant(date, h ?? 0, m ?? 0);
};

/** Faux calendrier : Shabbat du vendredi 11 décembre 2026, allumage 17h20, havdala 18h15. */
const SHABBAT_START = at("2026-12-11", "17:20");
const SHABBAT_END = at("2026-12-12", "18:15");
const shabbatQuiet: QuietCheck = (t) => t >= SHABBAT_START && t < SHABBAT_END;
const never: QuietCheck = () => false;
const candle = () => at("2026-12-11", "17:22");

let transport: LogTransport;
let notifier: PushNotifier;

const ctxAt = (now: number): CronCtx => ({ db, env, now, notify: notifier });
const runAll = async (now: number, isQuiet: QuietCheck) => {
  const opts = { isQuiet, candleLighting: candle };
  await remindIncompleteCalls(ctxAt(now), opts);
  await remindUpcomingEvents(ctxAt(now), opts);
  await remindFriday(ctxAt(now), opts);
};

/** Envois reçus : un par appareil, l'appareil `tok-<id>` appartient au membre `<id>`. */
const sent = () =>
  transport.sent.map((s) => ({ user: s.token.slice(4), kind: s.push.data.kind, push: s.push }));
const recipients = (kind?: string) =>
  sent()
    .filter((s) => !kind || s.kind === kind)
    .map((s) => s.user)
    .sort();

async function addUser(
  id: string,
  opts: {
    resident?: boolean;
    lang?: "fr" | "en";
    deleted?: boolean;
    arrivalAt?: number;
    departureAt?: number;
  },
) {
  await db.insert(users).values({
    id,
    name: id,
    lang: opts.lang ?? "fr",
    resident: opts.resident ?? false,
    arrivalAt: opts.arrivalAt ?? null,
    departureAt: opts.departureAt ?? null,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: opts.deleted ? 1 : null,
  });
  await db
    .insert(devices)
    .values({ token: `tok-${id}`, userId: id, platform: "ios", createdAt: 0, lastSeenAt: 0 });
}

async function addCall(
  id: string,
  startsAt: number,
  opts: Partial<typeof calls.$inferInsert> = {},
): Promise<void> {
  await db.insert(calls).values({
    id,
    prayer: "mincha",
    startsAt,
    place: "Synagogue",
    createdBy: "rav",
    createdAt: startsAt - 6 * 60 * MINUTE,
    updatedAt: 0,
    ...opts,
  });
}

async function addEvent(id: string, startsAt: number, answers: Record<string, "yes" | "maybe" | "no">) {
  await db.insert(events).values({
    id,
    titleFr: "Dîner de Hanoucca",
    titleEn: "Chanukah dinner",
    startsAt,
    place: "Eden Rock",
    createdBy: "rav",
    createdAt: startsAt - 7 * 24 * 60 * MINUTE,
    updatedAt: 0,
  });
  for (const [userId, answer] of Object.entries(answers)) {
    await db.insert(eventResponses).values({ eventId: id, userId, answer, respondedAt: 0 });
  }
}

beforeEach(async () => {
  for (const t of [callResponses, eventResponses, calls, events, devices, notificationLog])
    await db.delete(t);
  await db.delete(users);
  transport = new LogTransport();
  notifier = new PushNotifier(db, transport);
  await addUser("rav", { resident: true });
  await addUser("r1", { resident: true });
  await addUser("r2", { resident: true, lang: "en" });
  await addUser("visitor", {});
  await addUser("tourist", { arrivalAt: at("2026-12-01", "00:00"), departureAt: at("2026-12-20", "00:00") });
  await addUser("gone", { resident: true, deleted: true });
});

describe("relance 30 minutes avant un appel incomplet", () => {
  const START = at("2026-12-09", "18:30"); // mercredi

  it("prévient les membres sur l'île qui n'ont pas répondu, une seule fois", async () => {
    await addCall("c1", START);
    await db.insert(callResponses).values({ callId: "c1", userId: "r1", answer: "yes", respondedAt: 0 });

    await runAll(at("2026-12-09", "17:45"), never);
    expect(sent()).toHaveLength(0);

    await runAll(at("2026-12-09", "18:00"), never);
    expect(recipients("call")).toEqual(["r2", "rav", "tourist"]);
    const fr = sent().find((s) => s.user === "rav")?.push;
    const en = sent().find((s) => s.user === "r2")?.push;
    expect(fr?.title).toBe("Min'ha · 18h30");
    expect(fr?.body).toContain("Il manque encore 9 personnes");
    expect(en?.title).toBe("Mincha · 6:30 PM");
    expect(fr?.category).toBe("MINYAN_CALL");
    expect(fr?.data.deeplink).toBe("/calls/c1");

    await runAll(at("2026-12-09", "18:00"), never);
    await runAll(at("2026-12-09", "18:15"), never);
    expect(sent()).toHaveLength(3);
  });

  it("deux passages simultanés du cron n'envoient qu'une fois", async () => {
    await addCall("c1", START);
    const now = at("2026-12-09", "18:01");
    await Promise.all([runAll(now, never), runAll(now, never), runAll(now, never)]);
    expect(recipients("call")).toEqual(["r1", "r2", "rav", "tourist"]);
  });

  it("audience « tous » : aussi les membres hors de l'île", async () => {
    await addCall("c1", START, { audience: "all" });
    await runAll(at("2026-12-09", "18:00"), never);
    expect(recipients("call")).toEqual(["r1", "r2", "rav", "tourist", "visitor"]);
  });

  it("rien pour un appel confirmé, annulé, ou lancé moins de 45 minutes avant", async () => {
    await addCall("confirmed", START, { status: "confirmed" });
    await addCall("cancelled", START, { status: "cancelled" });
    await addCall("late", START, { createdAt: START - 40 * MINUTE });
    await runAll(at("2026-12-09", "18:00"), never);
    expect(sent()).toHaveLength(0);
  });

  it("rien si les 10 ont déjà répondu oui", async () => {
    await addCall("full", START);
    for (let i = 0; i < 10; i++) {
      await addUser(`m${i}`, { resident: true });
      await db
        .insert(callResponses)
        .values({ callId: "full", userId: `m${i}`, answer: "yes", respondedAt: 0 });
    }
    await runAll(at("2026-12-09", "18:00"), never);
    expect(sent()).toHaveLength(0);
  });
});

describe("panne de FCM", () => {
  it("une relance qui n'a pu partir nulle part est retentée au passage suivant", async () => {
    await addCall("c1", at("2026-12-09", "18:30"));
    const failing: PushTransport = { send: async () => "error" };
    notifier = new PushNotifier(db, failing);
    await runAll(at("2026-12-09", "18:00"), never);
    const row = await db.select().from(calls).where(eq(calls.id, "c1")).get();
    expect(row?.remindedAt).toBeNull();

    notifier = new PushNotifier(db, transport);
    await runAll(at("2026-12-09", "18:15"), never);
    expect(recipients("call")).toEqual(["r1", "r2", "rav", "tourist"]);
    const after = await db.select().from(calls).where(eq(calls.id, "c1")).get();
    expect(after?.remindedAt).toBe(at("2026-12-09", "18:15"));
  });
});

describe("rappel la veille d'un événement", () => {
  it("prévient ceux qui ont répondu Oui ou Peut-être, une seule fois", async () => {
    await addEvent("e1", at("2026-12-10", "19:00"), { r1: "yes", r2: "maybe", rav: "no", gone: "yes" });
    await runAll(at("2026-12-09", "18:45"), never);
    expect(sent()).toHaveLength(0);
    await runAll(at("2026-12-09", "19:00"), never);
    await runAll(at("2026-12-09", "19:15"), never);
    expect(recipients("event")).toEqual(["r1", "r2"]);
    const fr = sent().find((s) => s.user === "r1")?.push;
    const en = sent().find((s) => s.user === "r2")?.push;
    expect(fr?.title).toBe("Demain : Dîner de Hanoucca");
    expect(fr?.body).toBe("à 19h00, Eden Rock");
    expect(en?.title).toBe("Tomorrow: Chanukah dinner");
    expect(fr?.category).toBe("EVENT");
  });

  it("un événement déplacé a droit à un nouveau rappel ; un événement supprimé n'en a pas", async () => {
    await addEvent("e1", at("2026-12-10", "19:00"), { r1: "yes" });
    await addEvent("e2", at("2026-12-10", "19:00"), { r1: "yes" });
    await db.update(events).set({ deletedAt: 1 }).where(eq(events.id, "e2"));
    await runAll(at("2026-12-09", "19:00"), never);
    expect(sent()).toHaveLength(1);
    await db
      .update(events)
      .set({ startsAt: at("2026-12-10", "20:00") })
      .where(eq(events.id, "e1"));
    await runAll(at("2026-12-09", "20:00"), never);
    expect(sent()).toHaveLength(2);
  });
});

describe("rappel du vendredi", () => {
  it("part vendredi à midi vers les membres sur l'île, avec l'heure d'allumage, une seule fois", async () => {
    await runAll(at("2026-12-10", "12:00"), never); // jeudi
    await runAll(at("2026-12-11", "11:45"), never);
    expect(sent()).toHaveLength(0);
    await Promise.all([runAll(at("2026-12-11", "12:00"), never), runAll(at("2026-12-11", "12:00"), never)]);
    await runAll(at("2026-12-11", "12:15"), never);
    expect(recipients("shabbat")).toEqual(["r1", "r2", "rav", "tourist"]);
    const fr = sent().find((s) => s.user === "r1")?.push;
    expect(fr?.title).toBe("Chabbat Chalom");
    expect(fr?.body).toBe("Allumage des bougies ce soir à 17h22.");
    expect(sent().find((s) => s.user === "r2")?.push.body).toBe("Candle lighting tonight at 5:22 PM.");
  });

  it("avancé au jeudi quand une fête tombe le vendredi : « demain soir »", async () => {
    // Faux jour de fête : du jeudi 17h30 au vendredi soir.
    const holiday: QuietCheck = (t) => t >= at("2026-12-10", "17:30") && t < at("2026-12-11", "18:30");
    for (let t = at("2026-12-10", "12:00"); t < at("2026-12-11", "17:00"); t += 15 * MINUTE) {
      await runAll(t + 7_000, holiday);
    }
    expect(recipients("shabbat")).toEqual(["r1", "r2", "rav", "tourist"]);
    expect(sent().find((s) => s.user === "r1")?.push.body).toBe("Allumage des bougies demain soir à 17h22.");
    expect(sent().find((s) => s.user === "r2")?.push.body).toBe(
      "Candle lighting tomorrow evening at 5:22 PM.",
    );
  });

  it("abandonné après 16h s'il n'a pas pu partir", async () => {
    await runAll(at("2026-12-11", "16:00"), never);
    expect(sent()).toHaveLength(0);
  });
});

describe("règle de silence de Shabbat", () => {
  it("aucune notification un samedi à midi", async () => {
    await addCall("sat-call", at("2026-12-12", "12:30"));
    await addEvent("sun-event", at("2026-12-13", "12:00"), { r1: "yes" });
    await runAll(at("2026-12-12", "12:00"), shabbatQuiet);
    expect(sent()).toHaveLength(0);
  });

  it("sur un week-end entier : rien entre l'allumage et la havdala, les rappels concernés partent avant", async () => {
    await addCall("sat-call", at("2026-12-12", "12:30")); // relance prévue samedi 12h : abandonnée
    await addCall("motsash-call", at("2026-12-12", "19:00")); // relance 18h30, après la havdala
    await addEvent("sun-event", at("2026-12-13", "12:00"), { r1: "yes" }); // veille = samedi 12h : avancée
    await addEvent("sat-night", at("2026-12-12", "20:30"), { r2: "maybe" }); // veille = vendredi 20h30 : avancée

    const log: { at: number; kind: string; id?: string }[] = [];
    for (let t = at("2026-12-11", "00:00"); t < at("2026-12-13", "00:00"); t += 15 * MINUTE) {
      const before = transport.sent.length;
      await runAll(t + 7_000, shabbatQuiet); // le cron démarre quelques secondes après le quart d'heure
      for (const s of transport.sent.slice(before))
        log.push({ at: t, kind: s.push.data.kind ?? "", id: s.push.data.id });
    }

    expect(log.filter((l) => shabbatQuiet(l.at))).toEqual([]);
    const firstAt = (id: string) => log.find((l) => l.id === id)?.at;
    expect(firstAt("sun-event")).toBe(at("2026-12-11", "17:15"));
    expect(firstAt("sat-night")).toBe(at("2026-12-11", "17:15"));
    expect(firstAt("sat-call")).toBeUndefined();
    expect(firstAt("motsash-call")).toBe(at("2026-12-12", "18:30"));
    expect(log.find((l) => l.kind === "shabbat")?.at).toBe(at("2026-12-11", "12:00"));
    // Chaque rappel n'est parti qu'une fois (un appareil par membre ici).
    const keys = log.map((l) => `${l.kind}:${l.id}`);
    expect(keys.filter((k) => k === "event:sun-event")).toHaveLength(1);
    expect(keys.filter((k) => k === "event:sat-night")).toHaveLength(1);
  });

  it("le rappel avancé dit le bon jour", async () => {
    await addEvent("sun-event", at("2026-12-13", "12:00"), { r1: "yes" });
    await runAll(at("2026-12-11", "17:15"), shabbatQuiet);
    expect(sent()[0]?.push.title).toBe("Dimanche : Dîner de Hanoucca");
  });
});

const calendarReady = (() => {
  try {
    isQuietPeriod(0);
    return true;
  } catch {
    return false;
  }
})();

describe("calendrier du Lot E", () => {
  it.skipIf(calendarReady)("tant qu'il n'est pas livré, aucun rappel automatique ne part", async () => {
    await addCall("c1", at("2026-12-09", "18:30"));
    const now = at("2026-12-09", "18:00");
    for (const task of cronTasks) await task.run(ctxAt(now));
    expect(sent()).toHaveLength(0);
  });

  it.skipIf(!calendarReady)("avec le vrai calendrier : rien un samedi à midi", async () => {
    await addCall("sat-call", at("2026-12-12", "12:30"));
    await addEvent("sun-event", at("2026-12-13", "12:00"), { r1: "yes" });
    const now = at("2026-12-12", "12:00");
    for (const task of cronTasks) await task.run(ctxAt(now));
    expect(sent()).toHaveLength(0);
  });
});

describe("outils", () => {
  it("isDue : à l'heure, en avance avant le silence, jamais pendant", () => {
    const slot = { target: 1000 * MINUTE, deadline: 1030 * MINUTE, maxAdvance: 120 * MINUTE };
    expect(isDue(999 * MINUTE, slot, never)).toBe(false);
    expect(isDue(1000 * MINUTE, slot, never)).toBe(true);
    expect(isDue(1030 * MINUTE, slot, never)).toBe(false);
    const quietFrom =
      (from: number): QuietCheck =>
      (t) =>
        t >= from;
    expect(isDue(950 * MINUTE, slot, quietFrom(970 * MINUTE))).toBe(false);
    expect(isDue(960 * MINUTE, slot, quietFrom(970 * MINUTE))).toBe(true);
    expect(isDue(970 * MINUTE, slot, quietFrom(970 * MINUTE))).toBe(false);
    expect(isDue(860 * MINUTE, slot, quietFrom(870 * MINUTE))).toBe(false); // trop tôt : abandonné
  });

  it("heure locale de St Barth", () => {
    const t = at("2026-12-11", "17:05");
    expect(new Date(t).toISOString()).toBe("2026-12-11T21:05:00.000Z");
    expect(localParts(t)).toEqual({ date: "2026-12-11", weekday: 5, hour: 17, minute: 5 });
    expect(formatTime(t, "fr")).toBe("17h05");
    expect(formatTime(t, "en")).toBe("5:05 PM");
  });
});
