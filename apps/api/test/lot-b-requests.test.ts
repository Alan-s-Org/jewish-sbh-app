import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "../src/db";
import { calls, events, relays, users } from "../src/db/schema";
import { yahrzeitLabel } from "../src/handlers/b/requests";
import { LogNotifier, setNotifierFactory } from "../src/notify";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();
const db = getDb(env.DB);
let outbox: LogNotifier;
beforeEach(() => {
  outbox = new LogNotifier();
  setNotifierFactory(() => outbox);
});

const HOUR = 3_600_000;
const kaddish = {
  type: "kaddish",
  deceasedName: "Yossef ben Avraham",
  parentName: "Avraham",
  relation: "père",
  dateOfDeath: Date.UTC(2025, 11, 1),
  occasion: "yahrzeit",
  prayer: "mincha_maariv",
} as const;

async function newRequest(token: string, details: unknown = kaddish, message = "Merci") {
  const r = await call("requests.create", { token, body: { details, message } });
  expect(r.status).toBe(200);
  return r.json;
}

describe("demandes au Rav", () => {
  it("un membre crée une demande ; l'équipe est prévenue", async () => {
    const rav = await devLogin(call, "Rav R", "rav");
    const m = await devLogin(call, "Demandeur");
    const req = await newRequest(m.token);
    expect(req).toMatchObject({
      type: "kaddish",
      status: "pending",
      requester: { id: m.me.id, name: "Demandeur" },
    });
    expect(req.details.deceasedName).toBe("Yossef ben Avraham");
    expect(req.requesterPhone).toBeNull();
    const push = outbox.outbox.find((o) => o.msg.data?.kind === "request");
    expect(push?.userIds).toContain(rav.me.id);
    expect(push?.userIds).not.toContain(m.me.id);
  });

  it("valide les champs propres à chaque type", async () => {
    const m = await devLogin(call, "Valide");
    const bad = await call("requests.create", { token: m.token, body: { details: { type: "refuah" } } });
    expect(bad.status).toBe(400);
    const ok = await call("requests.create", {
      token: m.token,
      body: { details: { type: "kashering", villa: "Villa Lagon" } },
    });
    expect(ok.status).toBe(200);
    expect(ok.json.details).toEqual({ type: "kashering", villa: "Villa Lagon" });
  });

  it("un membre ne voit que ses propres demandes", async () => {
    const a = await devLogin(call, "Membre A");
    const b = await devLogin(call, "Membre B");
    const ra = await newRequest(a.token);
    await newRequest(b.token, { type: "other" });

    const listA = await call("requests.list", { token: a.token });
    expect(listA.json.requests.map((r: { id: string }) => r.id)).toEqual([ra.id]);
    expect((await call("requests.get", { token: b.token, params: { id: ra.id } })).status).toBe(404);
    expect((await call("requests.get", { token: a.token, params: { id: ra.id } })).status).toBe(200);
    expect((await call("requests.list", { token: a.token, query: { scope: "inbox" } })).status).toBe(403);
  });

  it("l'équipe voit toute la boîte, avec le téléphone du demandeur", async () => {
    const admin = await devLogin(call, "Admin Boîte", "admin");
    const m = await devLogin(call, "Avec Tel");
    await db.update(users).set({ phone: "+590 690 11 22 33" }).where(eq(users.id, m.me.id));
    const req = await newRequest(m.token, { type: "study", topic: "Paracha" });

    const inbox = await call("requests.list", {
      token: admin.token,
      query: { scope: "inbox", status: "pending" },
    });
    const found = inbox.json.requests.find((r: { id: string }) => r.id === req.id);
    expect(found.requesterPhone).toBe("+590 690 11 22 33");
    // Sans scope, l'équipe ne voit que ses propres demandes.
    const mine = await call("requests.list", { token: admin.token });
    expect(mine.json.requests).toEqual([]);
  });

  it("un relais dans ses dates accède à la boîte ; un relais expiré reçoit 403", async () => {
    const r1 = await devLogin(call, "Relais Actif");
    const r2 = await devLogin(call, "Relais Expiré");
    const rav = await devLogin(call, "Rav Relais", "rav");
    const now = Date.now();
    await db.insert(relays).values([
      {
        id: crypto.randomUUID(),
        userId: r1.me.id,
        startsAt: now - HOUR,
        endsAt: now + HOUR,
        createdBy: rav.me.id,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: r2.me.id,
        startsAt: now - 3 * HOUR,
        endsAt: now - HOUR,
        createdBy: rav.me.id,
        createdAt: now,
      },
    ]);
    expect((await call("requests.list", { token: r1.token, query: { scope: "inbox" } })).status).toBe(200);
    expect((await call("requests.list", { token: r2.token, query: { scope: "inbox" } })).status).toBe(403);
  });

  it("accepter une demande de Kaddish crée un appel avec la bonne prière et la bonne date", async () => {
    const rav = await devLogin(call, "Rav Kaddish", "rav");
    const m = await devLogin(call, "Endeuillé");
    const req = await newRequest(m.token);
    const startsAt = Date.now() + 5 * HOUR;

    const r = await call("requests.accept", {
      token: rav.token,
      params: { id: req.id },
      body: {
        as: "call",
        call: { prayer: "mincha_maariv", startsAt, place: "Synagogue, Gustavia", note: "Kaddish" },
        reply: "C'est prévu ce soir.",
      },
    });
    expect(r.status).toBe(200);
    expect(r.json.linked.kind).toBe("call");
    expect(r.json.request).toMatchObject({
      status: "accepted",
      reply: "C'est prévu ce soir.",
      handledBy: { id: rav.me.id },
      linked: r.json.linked,
    });

    const c = await db.select().from(calls).where(eq(calls.id, r.json.linked.id)).get();
    expect(c).toMatchObject({
      prayer: "mincha_maariv",
      startsAt,
      kaddish: true,
      status: "open",
      requestId: req.id,
      createdBy: rav.me.id,
    });
    // Le demandeur est prévenu.
    expect(outbox.outbox.some((o) => o.userIds.includes(m.me.id) && o.msg.data?.id === req.id)).toBe(true);
  });

  it("une demande ne s'accepte qu'une fois, même avec deux clics simultanés", async () => {
    const a1 = await devLogin(call, "Admin Un", "admin");
    const a2 = await devLogin(call, "Admin Deux", "admin");
    const m = await devLogin(call, "Pressé");
    const req = await newRequest(m.token, { type: "minyan", prayer: "shacharit", place: "Villa" });
    const body = {
      as: "call",
      call: { prayer: "shacharit", startsAt: Date.now() + 10 * HOUR, place: "Villa" },
    } as const;
    const [x, y] = await Promise.all([
      call("requests.accept", { token: a1.token, params: { id: req.id }, body }),
      call("requests.accept", { token: a2.token, params: { id: req.id }, body }),
    ]);
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    const created = await db.select().from(calls).where(eq(calls.requestId, req.id));
    expect(created).toHaveLength(1);
  });

  it("accepter en événement prérempli renvoie son id", async () => {
    const rav = await devLogin(call, "Rav Event", "rav");
    const m = await devLogin(call, "Bar Mitsva");
    const req = await newRequest(m.token, { type: "study", barMitzvah: true });
    const r = await call("requests.accept", {
      token: rav.token,
      params: { id: req.id },
      body: {
        as: "event",
        event: {
          title: { fr: "Bar Mitsva", en: "Bar Mitzvah" },
          startsAt: Date.now() + 48 * HOUR,
          notify: false,
        },
      },
    });
    expect(r.status).toBe(200);
    expect(r.json.linked.kind).toBe("event");
    const e = await db.select().from(events).where(eq(events.id, r.json.linked.id)).get();
    expect(e).toMatchObject({ titleFr: "Bar Mitsva", requestId: req.id });
  });

  it("accepter par une simple réponse, puis refuser une autre demande", async () => {
    const rav = await devLogin(call, "Rav Réponse", "rav");
    const m = await devLogin(call, "Malade");
    const r1 = await newRequest(m.token, { type: "refuah", patientName: "Sarah bat Léa" });
    const ok = await call("requests.accept", {
      token: rav.token,
      params: { id: r1.id },
      body: { as: "reply", reply: "Nous prierons pour elle." },
    });
    expect(ok.json).toMatchObject({ linked: null, request: { status: "accepted", linked: null } });

    const r2 = await newRequest(m.token, { type: "other" });
    const no = await call("requests.decline", {
      token: rav.token,
      params: { id: r2.id },
      body: { reply: "Pas possible cette semaine." },
    });
    expect(no.json).toMatchObject({ status: "declined", reply: "Pas possible cette semaine." });
    const again = await call("requests.decline", {
      token: rav.token,
      params: { id: r2.id },
      body: { reply: "x" },
    });
    expect(again.status).toBe(409);
    // Le demandeur voit la réponse, pas l'équipe qui le voit lui.
    const seen = await call("requests.get", { token: m.token, params: { id: r2.id } });
    expect(seen.json).toMatchObject({ reply: "Pas possible cette semaine.", requesterPhone: null });
  });

  it("un membre ne peut ni accepter ni refuser", async () => {
    const m = await devLogin(call, "Curieux");
    const req = await newRequest(m.token);
    expect(
      (await call("requests.decline", { token: m.token, params: { id: req.id }, body: { reply: "non" } }))
        .status,
    ).toBe(403);
  });

  it("yahrzeit : la date hébraïque est enregistrée quand le calendrier est disponible", async () => {
    // Avant le Lot E, hebrewDate lève NotImplementedError : la demande est acceptée sans date.
    const label = yahrzeitLabel(kaddish.dateOfDeath);
    expect(label === null || /^\d{1,2} [A-Za-z ]+$/.test(label)).toBe(true);
    const rav = await devLogin(call, "Rav Yahrzeit", "rav");
    const m = await devLogin(call, "Yahrzeit");
    const req = await newRequest(m.token);
    const r = await call("requests.accept", {
      token: rav.token,
      params: { id: req.id },
      body: { as: "reply", reply: "Noté." },
    });
    expect(r.json.request.yahrzeitHebrew).toBe(label);
  });
});
