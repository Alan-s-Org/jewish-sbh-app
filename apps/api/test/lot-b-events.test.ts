import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { fold } from "../src/handlers/b/ics";
import { LogNotifier, setNotifierFactory } from "../src/notify";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();
const HOUR = 3_600_000;
let outbox: LogNotifier;
beforeEach(() => {
  outbox = new LogNotifier();
  setNotifierFactory(() => outbox);
});

async function createEvent(token: string, extra: Record<string, unknown> = {}) {
  const r = await call("events.create", {
    token,
    body: {
      title: { fr: "Kiddouch de Shabbat", en: "Shabbat Kiddush" },
      body: { fr: "Après l'office, buffet; vins", en: "After services" },
      startsAt: Date.now() + 24 * HOUR,
      endsAt: Date.now() + 26 * HOUR,
      place: "Synagogue, Gustavia",
      ...extra,
    },
  });
  expect(r.status).toBe(200);
  return r.json;
}

describe("événements", () => {
  it("l'équipe crée, modifie et supprime ; les membres sont prévenus", async () => {
    const rav = await devLogin(call, "Rav E", "rav");
    const m = await devLogin(call, "Membre E");
    const ev = await createEvent(rav.token);
    expect(ev).toMatchObject({
      counts: { yes: 0, maybe: 0, no: 0 },
      myAnswer: null,
      createdBy: { name: "Rav E" },
    });
    const push = outbox.outbox.find((o) => o.msg.data?.id === ev.id);
    expect(push?.userIds).toContain(m.me.id);
    expect(push?.userIds).not.toContain(rav.me.id);

    expect(
      (await call("events.create", { token: m.token, body: { title: { fr: "x", en: "" }, startsAt: 1 } }))
        .status,
    ).toBe(403);

    const upd = await call("events.update", {
      token: rav.token,
      params: { id: ev.id },
      body: { place: "Plage" },
    });
    expect(upd.json).toMatchObject({ place: "Plage", title: { fr: "Kiddouch de Shabbat" } });
    const bad = await call("events.update", {
      token: rav.token,
      params: { id: ev.id },
      body: { endsAt: ev.startsAt - 1 },
    });
    expect(bad.status).toBe(400);

    expect((await call("events.delete", { token: rav.token, params: { id: ev.id } })).json).toEqual({
      ok: true,
    });
    expect((await call("events.get", { token: m.token, params: { id: ev.id } })).status).toBe(404);
    const list = await call("events.list", { token: m.token });
    expect(list.json.events.some((e: { id: string }) => e.id === ev.id)).toBe(false);
  });

  it("une modification partielle garde les champs non envoyés", async () => {
    const rav = await devLogin(call, "Rav Patch", "rav");
    const key = "0193a000-0000-7000-8000-000000000998.png";
    const ev = await createEvent(rav.token, { imageKey: key });
    const r = await call("events.update", {
      token: rav.token,
      params: { id: ev.id },
      body: { place: "Plage" },
    });
    expect(r.json).toMatchObject({
      place: "Plage",
      body: ev.body,
      endsAt: ev.endsAt,
      imageKey: key,
      title: ev.title,
    });
    const cleared = await call("events.update", {
      token: rav.token,
      params: { id: ev.id },
      body: { endsAt: null },
    });
    expect(cleared.json).toMatchObject({ endsAt: null, place: "Plage", imageKey: key });
  });

  it("notify=false n'envoie rien", async () => {
    const rav = await devLogin(call, "Rav Silence", "rav");
    const ev = await createEvent(rav.token, { notify: false });
    expect(outbox.outbox.some((o) => o.msg.data?.id === ev.id)).toBe(false);
  });

  it("réponses Oui / Peut-être / Non, avec comptes et changement d'avis", async () => {
    const rav = await devLogin(call, "Rav R", "rav");
    const [a, b, c] = await Promise.all([devLogin(call, "Ra"), devLogin(call, "Rb"), devLogin(call, "Rc")]);
    const ev = await createEvent(rav.token);
    await call("events.respond", { token: a.token, params: { id: ev.id }, body: { answer: "yes" } });
    await call("events.respond", { token: b.token, params: { id: ev.id }, body: { answer: "maybe" } });
    const r = await call("events.respond", { token: c.token, params: { id: ev.id }, body: { answer: "no" } });
    expect(r.json).toMatchObject({ counts: { yes: 1, maybe: 1, no: 1 }, myAnswer: "no" });
    const r2 = await call("events.respond", {
      token: c.token,
      params: { id: ev.id },
      body: { answer: "yes" },
    });
    expect(r2.json).toMatchObject({ counts: { yes: 2, maybe: 1, no: 0 }, myAnswer: "yes" });
    const asB = await call("events.get", { token: b.token, params: { id: ev.id } });
    expect(asB.json.myAnswer).toBe("maybe");
    expect(
      (await call("events.respond", { token: a.token, params: { id: ev.id }, body: { answer: "oui" } }))
        .status,
    ).toBe(400);
  });

  it("liste : à venir pour les membres, passé récent pour l'équipe avec pastDays", async () => {
    const rav = await devLogin(call, "Rav Liste", "rav");
    const m = await devLogin(call, "Liste");
    const past = await createEvent(rav.token, {
      startsAt: Date.now() - 48 * HOUR,
      endsAt: Date.now() - 47 * HOUR,
    });
    const running = await createEvent(rav.token, { startsAt: Date.now() - HOUR, endsAt: Date.now() + HOUR });
    const ids = (r: { json: { events: { id: string }[] } }) => r.json.events.map((e) => e.id);

    const forMember = await call("events.list", { token: m.token, query: { pastDays: "7" } });
    expect(ids(forMember)).toContain(running.id);
    expect(ids(forMember)).not.toContain(past.id);
    const forTeam = await call("events.list", { token: rav.token, query: { pastDays: "7" } });
    expect(ids(forTeam)).toContain(past.id);
    const sorted = forTeam.json.events.map((e: { startsAt: number }) => e.startsAt);
    expect(sorted).toEqual([...sorted].sort((x: number, y: number) => x - y));
  });

  it("dédicace de Kiddouch : proposée par un membre, validée par l'équipe", async () => {
    const rav = await devLogin(call, "Rav D", "rav");
    const author = await devLogin(call, "Donateur");
    const other = await devLogin(call, "Autre");
    const ev = await createEvent(rav.token);

    const p = await call("events.dedication.propose", {
      token: author.token,
      params: { id: ev.id },
      body: { text: "En mémoire de Yossef ben Avraham" },
    });
    expect(p.json.dedication).toMatchObject({ status: "pending", by: { id: author.me.id } });
    expect(outbox.outbox.some((o) => o.userIds.includes(rav.me.id) && o.msg.data?.id === ev.id)).toBe(true);

    // Les autres membres ne voient pas une dédicace en attente.
    expect(
      (await call("events.get", { token: other.token, params: { id: ev.id } })).json.dedication,
    ).toBeNull();
    // Une seule dédicace par Kiddouch.
    const clash = await call("events.dedication.propose", {
      token: other.token,
      params: { id: ev.id },
      body: { text: "En l'honneur de" },
    });
    expect(clash.status).toBe(409);
    expect(
      (
        await call("events.dedication.review", {
          token: author.token,
          params: { id: ev.id },
          body: { approve: true },
        })
      ).status,
    ).toBe(403);

    const ok = await call("events.dedication.review", {
      token: rav.token,
      params: { id: ev.id },
      body: { approve: true },
    });
    expect(ok.json.dedication).toMatchObject({ status: "approved", by: { name: "Donateur" } });
    const seen = await call("events.get", { token: other.token, params: { id: ev.id } });
    expect(seen.json.dedication).toEqual({
      text: "En mémoire de Yossef ben Avraham",
      status: "approved",
      by: null,
    });

    const removed = await call("events.dedication.review", {
      token: rav.token,
      params: { id: ev.id },
      body: { approve: false },
    });
    expect(removed.json.dedication).toBeNull();
  });

  it("fichier .ics : public, valide et lisible par Calendrier", async () => {
    const rav = await devLogin(call, "Rav Ics", "rav");
    const ev = await createEvent(rav.token, {
      title: {
        fr: "Hanoucca sur la plage, avec beignets et sufganiot pour tous les enfants de l'île",
        en: "Chanukah",
      },
    });
    const fr = await call("events.ics", { params: { id: ev.id } });
    expect(fr.status).toBe(200);
    expect(fr.res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    const ics = await (await createApp().request(`/events/${ev.id}/ics`, {}, env)).text();
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain(`UID:${ev.id}@`);
    expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z\r\n/);
    expect(ics).toContain("DESCRIPTION:Après l'office\\, buffet; vins");
    // Lignes de 75 octets maximum, repliées par CRLF + espace.
    for (const line of ics.split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain(
      "SUMMARY:Hanoucca sur la plage\\, avec beignets et sufganiot pour tous les enfants de l'île",
    );

    const en = await createApp().request(
      `/events/${ev.id}/ics`,
      { headers: { "accept-language": "en-US,en;q=0.9" } },
      env,
    );
    expect(await en.text()).toContain("SUMMARY:Chanukah");

    expect((await call("events.ics", { params: { id: crypto.randomUUID() } })).status).toBe(404);
  });

  it("fold ne coupe pas un caractère multioctet", () => {
    const line = `SUMMARY:${"é".repeat(80)}`;
    const parts = fold(line).split("\r\n ");
    expect(parts.join("")).toBe(line);
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
  });

  it("imageUrl pointe vers /media/:key", async () => {
    const rav = await devLogin(call, "Rav Img", "rav");
    const key = "0193a000-0000-7000-8000-000000000999.jpg";
    const ev = await createEvent(rav.token, { imageKey: key });
    expect(ev.imageUrl).toBe(`${env.PUBLIC_URL.replace(/\/+$/, "")}/media/${key}`);
  });
});
