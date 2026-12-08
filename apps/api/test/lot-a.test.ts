import { env } from "cloudflare:workers";
import { MINYAN_SIZE } from "@sbh/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callHandlers } from "../src/handlers/a/calls";
import { isInStBarth } from "../src/handlers/a/presence";
import { LogNotifier, setNotifierFactory } from "../src/notify";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let notifier: LogNotifier;
beforeEach(() => {
  notifier = new LogNotifier();
  setNotifierFactory(() => notifier);
});

let seq = 0;
/** Membre neuf (nom unique), éventuellement résident ou avec un profil. */
async function member(
  prefix: string,
  opts: { role?: "member" | "admin" | "rav"; profile?: Record<string, unknown> } = {},
) {
  const { token, me } = await devLogin(call, `${prefix} ${++seq}`, opts.role ?? "member");
  if (opts.profile) {
    const r = await call("me.update", { token, body: opts.profile });
    expect(r.status, JSON.stringify(r.json)).toBe(200);
  }
  return { token, id: me.id };
}

async function newCall(token: string, body: Record<string, unknown> = {}) {
  const r = await call("calls.create", {
    token,
    body: { prayer: "mincha", startsAt: Date.now() + 2 * HOUR, place: "Centre Chabad", ...body },
  });
  expect(r.status, JSON.stringify(r.json)).toBe(200);
  return r.json;
}

const kinds = (title: string) => notifier.outbox.filter((m) => m.msg.title.fr.startsWith(title));

describe("profil", () => {
  it("modifie le profil et termine l'accueil", async () => {
    const { token } = await devLogin(call, "Profil");
    const r = await call("me.update", {
      token,
      body: { name: "Chaya", phone: "+590 690 00 00 00", lang: "en", directoryConsent: true },
    });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({
      name: "Chaya",
      phone: "+590 690 00 00 00",
      lang: "en",
      directoryConsent: true,
    });
    expect((await call("me.get", { token })).json.lang).toBe("en");
  });

  it("refuse un départ avant l'arrivée, même en deux fois", async () => {
    const { token } = await member("Dates");
    const t = Date.now() + 5 * DAY;
    expect((await call("me.update", { token, body: { arrivalAt: t } })).status).toBe(200);
    const r = await call("me.update", { token, body: { departureAt: t - DAY } });
    expect(r.status).toBe(400);
  });

  it("les dates de séjour qui couvrent maintenant rendent présent sur l'île", async () => {
    const { token } = await member("Séjour");
    const r = await call("me.update", {
      token,
      body: { arrivalAt: Date.now() - DAY, departureAt: Date.now() + DAY },
    });
    expect(r.json.onIsland).toBe(true);
  });

  it("supprime le compte : données effacées, session fermée, réponses retirées", async () => {
    const rav = await member("Rav", { role: "rav" });
    const m = await member("Supprimé", { profile: { phone: "0690000000", directoryConsent: true } });
    const c = await newCall(rav.token);
    await call("calls.respond", { token: m.token, params: { id: c.id }, body: { answer: "yes" } });

    expect((await call("me.delete", { token: m.token })).status).toBe(200);
    expect((await call("me.get", { token: m.token })).status).toBe(401);

    const row = await env.DB.prepare("select * from users where id = ?").bind(m.id).first();
    expect(row).toMatchObject({ name: "", phone: null, email: null, apple_sub: null, directory_consent: 0 });
    expect(row?.deleted_at).toBeTypeOf("number");
    const after = await call("calls.get", { token: rav.token, params: { id: c.id } });
    expect(after.json.yesCount).toBe(0);
  });
});

describe("position", () => {
  it("connaît le cadre de St Barth", () => {
    expect(isInStBarth(17.9, -62.85)).toBe(true); // Gustavia
    expect(isInStBarth(18.07, -63.08)).toBe(false); // Saint-Martin
    expect(isInStBarth(17.9, 62.85)).toBe(false); // longitude Est
  });

  it("une position sur l'île donne 3 jours de présence, hors de l'île l'efface", async () => {
    const { token } = await member("Position");
    const before = Date.now();
    const inside = await call("me.location", { token, body: { lat: 17.8967, lng: -62.8508 } });
    expect(inside.status).toBe(200);
    expect(inside.json.onIsland).toBe(true);
    expect(inside.json.onIslandUntil).toBeGreaterThanOrEqual(before + 3 * DAY);
    expect(inside.json.onIslandUntil).toBeLessThanOrEqual(Date.now() + 3 * DAY);

    const imprecise = await call("me.location", { token, body: { lat: 48.85, lng: 2.35, accuracy: 20000 } });
    expect(imprecise.json.onIsland).toBe(true);

    const outside = await call("me.location", { token, body: { lat: 48.85, lng: 2.35 } });
    expect(outside.json).toEqual({ onIsland: false, onIslandUntil: null });
  });

  it("la position n'apparaît dans aucun journal ni en base", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((k) =>
      vi.spyOn(console, k).mockImplementation(() => {}),
    );
    try {
      const { token } = await member("Discret");
      await call("me.location", { token, body: { lat: 17.9123457, lng: -62.8345679, accuracy: 12.5 } });
      await call("me.location", { token, body: { lat: 18.0123457, lng: -63.0345679 } });
      const logged = spies.flatMap((s) => s.mock.calls).map((args) => JSON.stringify(args));
      expect(logged.join("\n")).not.toMatch(/9123457|8345679|0123457|0345679/);
    } finally {
      for (const s of spies) s.mockRestore();
    }
    const tables = await env.DB.prepare(
      "select name from sqlite_master where type = 'table' and name not like '\\_%' escape '\\' and name not like 'sqlite%' and name not like 'd1%'",
    ).all<{ name: string }>();
    for (const { name } of tables.results) {
      const rows = await env.DB.prepare(`select * from "${name}"`).all();
      expect(JSON.stringify(rows.results), name).not.toMatch(/9123457|8345679|0123457|0345679/);
    }
  });
});

describe("appels", () => {
  it("un membre hors de l'île ne fait pas partie de l'audience", async () => {
    const admin = await member("Admin", { role: "admin" });
    const resident = await member("Résident", { profile: { resident: true } });
    const visitor = await member("Visiteur");
    await call("me.location", { token: visitor.token, body: { lat: 17.9, lng: -62.85 } });
    const away = await member("Absent", {
      profile: { arrivalAt: Date.now() + 10 * DAY, departureAt: Date.now() + 20 * DAY },
    });

    const c = await newCall(admin.token, { kaddish: true });
    const sent = notifier.outbox.find((m) => m.msg.data?.id === c.id);
    expect(sent?.userIds).toContain(resident.id);
    expect(sent?.userIds).toContain(visitor.id);
    expect(sent?.userIds).not.toContain(away.id);
    expect(sent?.userIds).not.toContain(admin.id);
    expect(sent?.msg.title.fr).toContain("Kaddish");

    const all = await newCall(admin.token, { audience: "all" });
    expect(notifier.outbox.find((m) => m.msg.data?.id === all.id)?.userIds).toContain(away.id);
  });

  it("seule l'équipe lance un appel, et « autre » demande un libellé", async () => {
    const m = await member("Simple");
    const body = { prayer: "mincha", startsAt: Date.now() + HOUR, place: "Ici" };
    expect((await call("calls.create", { token: m.token, body })).status).toBe(403);
    const rav = await member("Rav", { role: "rav" });
    expect(
      (await call("calls.create", { token: rav.token, body: { ...body, prayer: "other" } })).status,
    ).toBe(400);
    const ok = await newCall(rav.token, { prayer: "other", prayerLabel: "Selihot" });
    expect(ok).toMatchObject({ prayer: "other", prayerLabel: "Selihot", status: "open", yesCount: 0 });
    const audit = await env.DB.prepare("select action from audit_log where target = ?").bind(ok.id).all();
    expect(audit.results).toEqual([{ action: "call.create" }]);
  });

  it("liste les appels à venir, pas les annulés ni les passés", async () => {
    const rav = await member("Rav", { role: "rav" });
    const later = await newCall(rav.token, { startsAt: Date.now() + 5 * HOUR });
    const sooner = await newCall(rav.token, { startsAt: Date.now() + HOUR });
    const pastBody = { prayer: "mincha", startsAt: Date.now() - 3 * HOUR, place: "x" };
    expect((await call("calls.create", { token: rav.token, body: pastBody })).status).toBe(400);
    const past = { id: crypto.randomUUID() };
    await env.DB.prepare(
      "insert into calls (id, prayer, starts_at, place, created_by, created_at, updated_at) values (?, 'mincha', ?, 'x', ?, 0, 0)",
    )
      .bind(past.id, pastBody.startsAt, rav.id)
      .run();
    const cancelled = await newCall(rav.token);
    await call("calls.cancel", { token: rav.token, params: { id: cancelled.id }, body: {} });

    const ids = (await call("calls.list", { token: rav.token })).json.calls.map((c: { id: string }) => c.id);
    expect(ids.indexOf(sooner.id)).toBeLessThan(ids.indexOf(later.id));
    expect(ids).not.toContain(past.id);
    expect(ids).not.toContain(cancelled.id);
  });

  it("répondre, changer d'avis, et garder l'ordre des réponses", async () => {
    const rav = await member("Rav", { role: "rav" });
    const a = await member("Avraham");
    const b = await member("Baruch");
    const c = await newCall(rav.token);
    const p = { id: c.id };
    await call("calls.respond", { token: a.token, params: p, body: { answer: "yes" } });
    await call("calls.respond", { token: b.token, params: p, body: { answer: "no" } });
    let r = await call("calls.respond", { token: b.token, params: p, body: { answer: "yes" } });
    expect(r.json).toMatchObject({ yesCount: 2, noCount: 0, myAnswer: "yes" });
    expect(r.json.attendees.map((x: { id: string }) => x.id)).toEqual([a.id, b.id]);
    // Répéter la même réponse ne fait pas passer en fin de liste.
    await call("calls.respond", { token: a.token, params: p, body: { answer: "yes" } });
    r = await call("calls.get", { token: a.token, params: p });
    expect(r.json.attendees.map((x: { id: string }) => x.id)).toEqual([a.id, b.id]);
    expect(r.json.createdBy.id).toBe(rav.id);
  });

  it(`${MINYAN_SIZE} réponses simultanées : une seule confirmation`, async () => {
    const rav = await member("Rav", { role: "rav" });
    const people = await Promise.all(Array.from({ length: MINYAN_SIZE + 2 }, () => member("Fidèle")));
    const c = await newCall(rav.token);
    const results = await Promise.all(
      people.map((m) =>
        call("calls.respond", { token: m.token, params: { id: c.id }, body: { answer: "yes" } }),
      ),
    );
    expect(results.map((r) => r.status)).toEqual(people.map(() => 200));

    const confirmations = kinds("Minyane confirmé").filter((m) => m.msg.data?.id === c.id);
    expect(confirmations).toHaveLength(1);
    expect(confirmations[0]?.opts?.dedupeKey).toBe(`call-confirmed:${c.id}`);
    expect(confirmations[0]?.userIds).toContain(rav.id);

    const final = await call("calls.get", { token: rav.token, params: { id: c.id } });
    expect(final.json).toMatchObject({ status: "confirmed", yesCount: MINYAN_SIZE + 2 });
    expect(final.json.confirmedAt).toBeTypeOf("number");
  });

  it("annuler prévient ceux qui viennent ; on ne répond plus à un appel annulé", async () => {
    const rav = await member("Rav", { role: "rav" });
    const yes = await member("Oui");
    const no = await member("Non");
    const c = await newCall(rav.token);
    await call("calls.respond", { token: yes.token, params: { id: c.id }, body: { answer: "yes" } });
    await call("calls.respond", { token: no.token, params: { id: c.id }, body: { answer: "no" } });

    expect((await call("calls.cancel", { token: yes.token, params: { id: c.id }, body: {} })).status).toBe(
      403,
    );
    const r = await call("calls.cancel", {
      token: rav.token,
      params: { id: c.id },
      body: { reason: "Pluie" },
    });
    expect(r.json.status).toBe("cancelled");
    const sent = kinds("Minyane annulé").find((m) => m.msg.data?.id === c.id);
    expect(sent?.userIds).toEqual([yes.id]);
    expect(sent?.msg.body.fr).toContain("Pluie");

    expect((await call("calls.cancel", { token: rav.token, params: { id: c.id }, body: {} })).status).toBe(
      409,
    );
    const late = await call("calls.respond", {
      token: no.token,
      params: { id: c.id },
      body: { answer: "yes" },
    });
    expect(late.status).toBe(409);
  });

  it("une annulation qui arrive pendant la réponse l'emporte (409, rien d'écrit)", async () => {
    const rav = await member("Rav", { role: "rav" });
    const m = await member("Retard");
    const c = await newCall(rav.token);
    const respond = callHandlers["calls.respond"];
    if (!respond) throw new Error("calls.respond manquant");
    // L'annulation tombe entre la lecture de l'appel et le batch de la réponse.
    const racing = makeClient({
      "calls.respond": async (ctx) => {
        const batch = ctx.db.batch.bind(ctx.db);
        ctx.db.batch = (async (q: Parameters<typeof batch>[0]) => {
          await env.DB.prepare("update calls set status = 'cancelled' where id = ?").bind(c.id).run();
          return batch(q);
        }) as unknown as typeof batch;
        return respond(ctx);
      },
    });
    const r = await racing("calls.respond", {
      token: m.token,
      params: { id: c.id },
      body: { answer: "yes" },
    });
    expect(r.status).toBe(409);
    const n = await env.DB.prepare("select count(*) as n from call_responses where call_id = ?")
      .bind(c.id)
      .first();
    expect(n?.n).toBe(0);
  });

  it("404 sur un appel inconnu", async () => {
    const m = await member("Curieux");
    const r = await call("calls.get", { token: m.token, params: { id: crypto.randomUUID() } });
    expect(r.status).toBe(404);
  });
});

describe("qui appeler", () => {
  it("annuaire, sur l'île, sans réponse, les plus assidus d'abord", async () => {
    const rav = await member("Rav", { role: "rav" });
    const onIsland = { resident: true, directoryConsent: true, phone: "0690 11 22 33" };
    const fidele = await member("Assidu", { profile: onIsland });
    const parfois = await member("Parfois", { profile: onIsland });
    const nouveau = await member("Nouveau", { profile: onIsland });
    const repondu = await member("Répondu", { profile: onIsland });
    const prive = await member("Privé", { profile: { resident: true } });
    const loin = await member("Loin", { profile: { directoryConsent: true } });

    // Historique : deux appels passés (créés directement en base, l'API refuse un appel passé ancien).
    const now = Date.now();
    for (const [i, who] of [
      [1, [fidele, parfois]],
      [2, [fidele]],
    ] as const) {
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "insert into calls (id, prayer, starts_at, place, created_by, created_at, updated_at) values (?, 'mincha', ?, 'x', ?, ?, ?)",
      )
        .bind(id, now - i * DAY, rav.id, now, now)
        .run();
      for (const m of who) {
        await env.DB.prepare(
          "insert into call_responses (call_id, user_id, answer, responded_at) values (?, ?, 'yes', ?)",
        )
          .bind(id, m.id, now - i * DAY)
          .run();
      }
    }

    const c = await newCall(rav.token);
    await call("calls.respond", { token: repondu.token, params: { id: c.id }, body: { answer: "no" } });
    const m = await member("Membre");
    expect((await call("calls.suggestions", { token: m.token, params: { id: c.id } })).status).toBe(403);

    const r = await call("calls.suggestions", { token: rav.token, params: { id: c.id } });
    expect(r.status).toBe(200);
    const ids = r.json.suggestions.map((s: { user: { id: string } }) => s.user.id);
    expect(ids.slice(0, 2)).toEqual([fidele.id, parfois.id]);
    expect(ids).toContain(nouveau.id);
    for (const x of [repondu, prive, loin, rav]) expect(ids).not.toContain(x.id);
    expect(r.json.suggestions[0]).toMatchObject({
      yesCount90d: 2,
      phone: "0690 11 22 33",
      lastYesAt: now - DAY,
    });
  });
});

describe("arrivées", () => {
  it("liste les arrivées des 14 prochains jours, réservée à l'équipe", async () => {
    const t = Date.now();
    const soon = await member("Bientôt", {
      profile: {
        arrivalAt: t + 2 * DAY,
        departureAt: t + 9 * DAY,
        phone: "0690 00 00 01",
        directoryConsent: true,
      },
    });
    const discreet = await member("Discrète", { profile: { arrivalAt: t + DAY, phone: "0690 00 00 02" } });
    const far = await member("Lointain", { profile: { arrivalAt: t + 30 * DAY } });
    const admin = await member("Admin", { role: "admin" });

    const m = await member("Membre");
    expect((await call("arrivals.list", { token: m.token })).status).toBe(403);

    const r = await call("arrivals.list", { token: admin.token });
    const list = r.json.arrivals as { user: { id: string; phone: string | null } }[];
    const ids = list.map((a) => a.user.id);
    expect(ids.indexOf(discreet.id)).toBeLessThan(ids.indexOf(soon.id));
    expect(ids).not.toContain(far.id);
    expect(list.find((a) => a.user.id === soon.id)?.user.phone).toBe("0690 00 00 01");
    expect(list.find((a) => a.user.id === discreet.id)?.user.phone).toBeNull();
  });
});

afterEach(() => vi.restoreAllMocks());
