import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "../src/db";
import { callResponses, calls, relays, requests, users } from "../src/db/schema";
import { uuidv7 } from "../src/lib/ids";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();
const db = getDb(env.DB);
const DAY = 86_400_000;

async function setUser(id: string, values: Partial<typeof users.$inferInsert>) {
  await db.update(users).set(values).where(eq(users.id, id));
}

async function addCall(startsAt: number, status: "open" | "confirmed" | "cancelled", createdBy: string) {
  const id = uuidv7();
  await db.insert(calls).values({
    id,
    prayer: "mincha",
    startsAt,
    place: "Synagogue",
    status,
    createdBy,
    createdAt: startsAt - DAY,
    updatedAt: startsAt - DAY,
  });
  return id;
}

async function answer(callId: string, userId: string, a: "yes" | "no") {
  await db.insert(callResponses).values({ callId, userId, answer: a, respondedAt: Date.now() });
}

describe("Lot D : rôles", () => {
  it("liste des membres réservée au Rav, sans les comptes supprimés", async () => {
    const rav = await devLogin(call, "Rav Roles", "rav");
    const admin = await devLogin(call, "Admin Roles", "admin");
    const gone = await devLogin(call, "Parti Roles");
    await setUser(gone.me.id, { deletedAt: Date.now() });

    const r = await call("team.users", { token: rav.token });
    expect(r.status).toBe(200);
    const ids = r.json.users.map((u: { id: string }) => u.id);
    expect(ids).toContain(admin.me.id);
    expect(ids).not.toContain(gone.me.id);
    expect(r.json.users.find((u: { id: string }) => u.id === admin.me.id).isTeam).toBe(true);

    expect((await call("team.users", { token: admin.token })).status).toBe(403);
  });

  it("le Rav nomme puis retire un admin, et c'est journalisé", async () => {
    const rav = await devLogin(call, "Rav Nomme", "rav");
    const m = await devLogin(call, "Futur Admin");
    expect((await call("relays.list", { token: m.token })).status).toBe(403);

    const up = await call("team.role", {
      token: rav.token,
      params: { id: m.me.id },
      body: { role: "admin" },
    });
    expect(up.status).toBe(200);
    expect(up.json).toMatchObject({ role: "admin", isTeam: true });
    expect((await call("relays.list", { token: m.token })).status).toBe(200);

    const down = await call("team.role", {
      token: rav.token,
      params: { id: m.me.id },
      body: { role: "member" },
    });
    expect(down.json).toMatchObject({ role: "member", isTeam: false });
    expect((await call("relays.list", { token: m.token })).status).toBe(403);

    const log = await call("audit.list", { token: rav.token });
    const mine = log.json.entries.filter((e: { target: string }) => e.target === m.me.id);
    expect(mine.map((e: { action: string }) => e.action)).toEqual([
      "role.update:member",
      "role.update:admin",
    ]);
    expect(mine[0].actor).toEqual({ id: rav.me.id, name: "Rav Nomme" });
  });

  it("refuse de changer son propre rôle, un membre inconnu, ou un admin qui nomme", async () => {
    const rav = await devLogin(call, "Rav Seul", "rav");
    const admin = await devLogin(call, "Admin Nomme", "admin");
    const self = await call("team.role", {
      token: rav.token,
      params: { id: rav.me.id },
      body: { role: "member" },
    });
    expect(self.status).toBe(409);
    const unknown = await call("team.role", {
      token: rav.token,
      params: { id: uuidv7() },
      body: { role: "admin" },
    });
    expect(unknown.status).toBe(404);
    const byAdmin = await call("team.role", {
      token: admin.token,
      params: { id: rav.me.id },
      body: { role: "member" },
    });
    expect(byAdmin.status).toBe(403);
  });
});

describe("Lot D : relais", () => {
  it("un relais dans ses dates fait partie de l'équipe ; retiré, il perd l'accès", async () => {
    const rav = await devLogin(call, "Rav Relais", "rav");
    const b = await devLogin(call, "Bahour Relais");
    const now = Date.now();
    const created = await call("relays.create", {
      token: rav.token,
      body: { userId: b.me.id, startsAt: now - DAY, endsAt: now + 7 * DAY },
    });
    expect(created.status).toBe(200);
    expect(created.json).toMatchObject({
      user: { id: b.me.id, name: "Bahour Relais" },
      active: true,
      createdBy: { id: rav.me.id, name: "Rav Relais" },
    });

    const list = await call("relays.list", { token: b.token });
    expect(list.status).toBe(200);
    expect(list.json.relays.map((r: { id: string }) => r.id)).toContain(created.json.id);
    expect((await call("directory.list", { token: b.token })).status).toBe(200);

    // Un relais ne gère pas les autres relais.
    const other = await call("relays.create", {
      token: b.token,
      body: { userId: b.me.id, startsAt: now, endsAt: now + DAY },
    });
    expect(other.status).toBe(403);

    expect((await call("relays.delete", { token: rav.token, params: { id: created.json.id } })).status).toBe(
      200,
    );
    expect((await call("directory.list", { token: b.token })).status).toBe(403);
    expect((await call("relays.delete", { token: rav.token, params: { id: created.json.id } })).status).toBe(
      404,
    );
  });

  it("un relais expiré reçoit 403, un relais à venir aussi", async () => {
    const rav = await devLogin(call, "Rav Expire", "rav");
    const past = await devLogin(call, "Relais Passe");
    const future = await devLogin(call, "Relais Futur");
    const now = Date.now();
    await db.insert(relays).values({
      id: uuidv7(),
      userId: past.me.id,
      startsAt: now - 10 * DAY,
      endsAt: now - DAY,
      createdBy: rav.me.id,
      createdAt: now - 10 * DAY,
    });
    await call("relays.create", {
      token: rav.token,
      body: { userId: future.me.id, startsAt: now + DAY, endsAt: now + 3 * DAY },
    });
    for (const t of [past.token, future.token]) {
      expect((await call("directory.list", { token: t })).status).toBe(403);
      expect((await call("relays.list", { token: t })).status).toBe(403);
    }
    const list = await call("relays.list", { token: rav.token });
    const byUser = (id: string) => list.json.relays.find((r: { user: { id: string } }) => r.user.id === id);
    expect(byUser(past.me.id).active).toBe(false);
    expect(byUser(future.me.id).active).toBe(false);
  });

  it("refuse des dates incohérentes ou un membre inconnu", async () => {
    const rav = await devLogin(call, "Rav Dates", "rav");
    const b = await devLogin(call, "Bahour Dates");
    const now = Date.now();
    const inverted = await call("relays.create", {
      token: rav.token,
      body: { userId: b.me.id, startsAt: now + DAY, endsAt: now },
    });
    expect(inverted.status).toBe(400);
    const over = await call("relays.create", {
      token: rav.token,
      body: { userId: b.me.id, startsAt: now - 3 * DAY, endsAt: now - DAY },
    });
    expect(over.status).toBe(400);
    const unknown = await call("relays.create", {
      token: rav.token,
      body: { userId: uuidv7(), startsAt: now, endsAt: now + DAY },
    });
    expect(unknown.status).toBe(404);
  });
});

describe("Lot D : annuaire", () => {
  it("ne montre que les membres qui ont donné leur accord ; retirer l'accord fait disparaître", async () => {
    const admin = await devLogin(call, "Admin Annuaire", "admin");
    const yes = await devLogin(call, "Élie Accord");
    const no = await devLogin(call, "Sans Accord");
    const gone = await devLogin(call, "Supprimé Accord");
    await setUser(yes.me.id, { directoryConsent: true, phone: "+590 690 00 00 01", neighborhood: "Lorient" });
    await setUser(gone.me.id, { directoryConsent: true, deletedAt: Date.now() });

    const ids = async () =>
      (await call("directory.list", { token: admin.token })).json.entries.map(
        (e: { user: { id: string } }) => e.user.id,
      );
    const first = await ids();
    expect(first).toContain(yes.me.id);
    expect(first).not.toContain(no.me.id);
    expect(first).not.toContain(gone.me.id);

    await setUser(yes.me.id, { directoryConsent: false });
    expect(await ids()).not.toContain(yes.me.id);
  });

  it("filtre par texte (sans accents) et par présence sur l'île", async () => {
    const admin = await devLogin(call, "Admin Filtre", "admin");
    const resident = await devLogin(call, "Hélène Résidente");
    const visitor = await devLogin(call, "Yossi Visiteur");
    await setUser(resident.me.id, { directoryConsent: true, resident: true, neighborhood: "Saint-Jean" });
    await setUser(visitor.me.id, { directoryConsent: true, resident: false });

    const byQ = await call("directory.list", { token: admin.token, query: { q: "helene" } });
    expect(byQ.json.entries.map((e: { user: { id: string } }) => e.user.id)).toEqual([resident.me.id]);
    const byPlace = await call("directory.list", { token: admin.token, query: { q: "saint-jean" } });
    expect(byPlace.json.entries).toHaveLength(1);

    const on = await call("directory.list", { token: admin.token, query: { onIsland: "true" } });
    const onIds = on.json.entries.map((e: { user: { id: string } }) => e.user.id);
    expect(onIds).toContain(resident.me.id);
    expect(onIds).not.toContain(visitor.me.id);
    const off = await call("directory.list", { token: admin.token, query: { onIsland: "false" } });
    expect(off.json.entries.map((e: { user: { id: string } }) => e.user.id)).toContain(visitor.me.id);
  });

  it("calcule l'assiduité sur 90 jours, le dernier oui, les yahrzeits et le nombre de notes", async () => {
    const rav = await devLogin(call, "Rav Assidu", "rav");
    const m = await devLogin(call, "Moshé Assidu");
    await setUser(m.me.id, { directoryConsent: true });
    const now = Date.now();
    const recent = await addCall(now - 2 * DAY, "confirmed", rav.me.id);
    const older = await addCall(now - 30 * DAY, "open", rav.me.id);
    const cancelled = await addCall(now - DAY, "cancelled", rav.me.id);
    const tooOld = await addCall(now - 120 * DAY, "confirmed", rav.me.id);
    const refused = await addCall(now - 3 * DAY, "confirmed", rav.me.id);
    const upcoming = await addCall(now + DAY, "open", rav.me.id);
    for (const id of [recent, older, cancelled, tooOld, upcoming]) await answer(id, m.me.id, "yes");
    await answer(refused, m.me.id, "no");

    await db.insert(requests).values({
      id: uuidv7(),
      type: "kaddish",
      details: { type: "kaddish", deceasedName: "Avraham ben Yaakov", occasion: "yahrzeit" },
      yahrzeitHebrew: "12 Kislev",
      requesterId: m.me.id,
      createdAt: now,
      updatedAt: now,
    });
    await call("directory.notes.create", {
      token: rav.token,
      params: { id: m.me.id },
      body: { body: "Vient le lundi" },
    });

    const r = await call("directory.list", { token: rav.token, query: { q: "Moshé" } });
    expect(r.status).toBe(200);
    expect(r.json.entries[0]).toMatchObject({
      user: { id: m.me.id, name: "Moshé Assidu" },
      attendance90d: 2,
      lastYesAt: now - 2 * DAY,
      noteCount: 1,
      yahrzeits: [{ deceasedName: "Avraham ben Yaakov", hebrewDate: "12 Kislev" }],
    });
  });

  it("chaque lecture de l'annuaire est journalisée", async () => {
    const rav = await devLogin(call, "Rav Lecteur", "rav");
    const admin = await devLogin(call, "Admin Lecteur", "admin");
    await call("directory.list", { token: admin.token });
    const log = await call("audit.list", { token: rav.token });
    expect(log.json.entries[0]).toMatchObject({
      action: "directory.read",
      actor: { id: admin.me.id },
      target: null,
    });
  });

  it("un membre simple n'a pas accès à l'annuaire ni au journal", async () => {
    const m = await devLogin(call, "Simple Membre");
    expect((await call("directory.list", { token: m.token })).status).toBe(403);
    expect((await call("directory.notes.list", { token: m.token, params: { id: m.me.id } })).status).toBe(
      403,
    );
    expect((await call("audit.list", { token: m.token })).status).toBe(403);
    const admin = await devLogin(call, "Admin Journal", "admin");
    expect((await call("audit.list", { token: admin.token })).status).toBe(403);
  });
});

describe("Lot D : notes", () => {
  it("créer, lister, modifier, supprimer", async () => {
    const admin = await devLogin(call, "Admin Notes", "admin");
    const m = await devLogin(call, "Membre Notes");
    const created = await call("directory.notes.create", {
      token: admin.token,
      params: { id: m.me.id },
      body: { body: "  Cohen  " },
    });
    expect(created.status).toBe(200);
    expect(created.json).toMatchObject({ userId: m.me.id, body: "Cohen", author: { id: admin.me.id } });

    const list = await call("directory.notes.list", { token: admin.token, params: { id: m.me.id } });
    expect(list.json.notes).toHaveLength(1);

    const upd = await call("directory.notes.update", {
      token: admin.token,
      params: { id: m.me.id, noteId: created.json.id },
      body: { body: "Cohen, fait la Birkat Cohanim" },
    });
    expect(upd.status).toBe(200);
    expect(upd.json.body).toBe("Cohen, fait la Birkat Cohanim");

    const del = await call("directory.notes.delete", {
      token: admin.token,
      params: { id: m.me.id, noteId: created.json.id },
    });
    expect(del.json).toEqual({ ok: true });
    expect(
      (await call("directory.notes.list", { token: admin.token, params: { id: m.me.id } })).json.notes,
    ).toEqual([]);
  });

  it("seuls l'auteur et le Rav modifient une note", async () => {
    const rav = await devLogin(call, "Rav Auteur", "rav");
    const a1 = await devLogin(call, "Admin Un", "admin");
    const a2 = await devLogin(call, "Admin Deux", "admin");
    const m = await devLogin(call, "Membre Auteur");
    const n = await call("directory.notes.create", {
      token: a1.token,
      params: { id: m.me.id },
      body: { body: "x" },
    });
    const p = { id: m.me.id, noteId: n.json.id };
    expect(
      (await call("directory.notes.update", { token: a2.token, params: p, body: { body: "y" } })).status,
    ).toBe(403);
    expect((await call("directory.notes.delete", { token: a2.token, params: p })).status).toBe(403);
    expect(
      (await call("directory.notes.update", { token: rav.token, params: p, body: { body: "z" } })).status,
    ).toBe(200);
    expect((await call("directory.notes.delete", { token: rav.token, params: p })).status).toBe(200);
  });

  it("404 pour une note d'un autre membre, un membre inconnu, ou une note vide refusée", async () => {
    const admin = await devLogin(call, "Admin 404", "admin");
    const m1 = await devLogin(call, "Membre Un 404");
    const m2 = await devLogin(call, "Membre Deux 404");
    const n = await call("directory.notes.create", {
      token: admin.token,
      params: { id: m1.me.id },
      body: { body: "x" },
    });
    const wrong = await call("directory.notes.update", {
      token: admin.token,
      params: { id: m2.me.id, noteId: n.json.id },
      body: { body: "y" },
    });
    expect(wrong.status).toBe(404);
    expect(
      (
        await call("directory.notes.create", {
          token: admin.token,
          params: { id: uuidv7() },
          body: { body: "x" },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await call("directory.notes.create", {
          token: admin.token,
          params: { id: m1.me.id },
          body: { body: "  " },
        })
      ).status,
    ).toBe(400);
  });
});
