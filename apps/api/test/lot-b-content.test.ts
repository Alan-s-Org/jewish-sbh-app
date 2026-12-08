import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { getDb } from "../src/db";
import { users } from "../src/db/schema";
import { LogNotifier, setNotifierFactory } from "../src/notify";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();
const db = getDb(env.DB);
let outbox: LogNotifier;
beforeEach(() => {
  outbox = new LogNotifier();
  setNotifierFactory(() => outbox);
});

describe("annonces", () => {
  it("l'équipe envoie à tous ou à ceux sur l'île ; liste des 20 dernières", async () => {
    const rav = await devLogin(call, "Rav A", "rav");
    const resident = await devLogin(call, "Résident");
    const away = await devLogin(call, "Absent");
    await db.update(users).set({ resident: true }).where(eq(users.id, resident.me.id));

    const r = await call("announcements.create", {
      token: rav.token,
      body: { body: { fr: "Office à 18h", en: "" }, audience: "on_island" },
    });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ audience: "on_island", author: { id: rav.me.id, name: "Rav A" } });
    const push = outbox.outbox.find((o) => o.msg.data?.id === r.json.id);
    expect(push?.userIds).toContain(resident.me.id);
    expect(push?.userIds).not.toContain(away.me.id);

    const all = await call("announcements.create", {
      token: rav.token,
      body: { body: { fr: "", en: "Hello" } },
    });
    expect(all.json.audience).toBe("all");
    expect(outbox.outbox.find((o) => o.msg.data?.id === all.json.id)?.userIds).toContain(away.me.id);

    expect(
      (await call("announcements.create", { token: away.token, body: { body: { fr: "x", en: "" } } })).status,
    ).toBe(403);
    expect(
      (await call("announcements.create", { token: rav.token, body: { body: { fr: " ", en: "" } } })).status,
    ).toBe(400);

    for (let i = 0; i < 20; i++)
      await call("announcements.create", { token: rav.token, body: { body: { fr: `n${i}`, en: "" } } });
    const list = await call("announcements.list", { token: away.token });
    expect(list.json.announcements).toHaveLength(20);
    expect(list.json.announcements[0].body.fr).toBe("n19");
    expect((await call("announcements.list")).status).toBe(401);
  });
});

describe("pages", () => {
  it("lecture publique, modification par l'équipe, deux types", async () => {
    const admin = await devLogin(call, "Admin P", "admin");
    const m = await devLogin(call, "Lecteur");
    const info = {
      kind: "info",
      position: 2,
      title: { fr: "Horaires", en: "Schedule" },
      body: { fr: "**Shabbat** à 18h", en: "**Shabbat** at 6pm" },
    };
    const put = await call("pages.upsert", { token: admin.token, params: { slug: "horaires" }, body: info });
    expect(put.json).toMatchObject({
      slug: "horaires",
      kind: "info",
      reviewStatus: "to_review",
      updatedBy: { name: "Admin P" },
    });
    await call("pages.upsert", {
      token: admin.token,
      params: { slug: "kaddish" },
      body: {
        kind: "text",
        title: { fr: "Kaddish", en: "Kaddish" },
        body: { fr: "Que soit magnifié…", en: "Magnified…" },
        hebrew: "יִתְגַּדַּל וְיִתְקַדַּשׁ",
        phonetic: "Yitgadal veyitkadach",
        reviewStatus: "reviewed",
      },
    });

    const edit = await call("pages.upsert", {
      token: admin.token,
      params: { slug: "horaires" },
      body: { ...info, body: { fr: "Shabbat à 18h30", en: "Shabbat at 6:30pm" } },
    });
    expect(edit.json.body.fr).toBe("Shabbat à 18h30");

    const pub = await call("pages.list");
    expect(pub.status).toBe(200);
    expect(pub.json.pages.map((p: { slug: string }) => p.slug)).toEqual(["horaires", "kaddish"]);
    const texts = await call("pages.list", { query: { kind: "text" } });
    expect(texts.json.pages).toHaveLength(1);
    expect(texts.json.pages[0]).toMatchObject({ hebrew: "יִתְגַּדַּל וְיִתְקַדַּשׁ", reviewStatus: "reviewed" });

    expect((await call("pages.get", { params: { slug: "kaddish" } })).json.phonetic).toBe(
      "Yitgadal veyitkadach",
    );
    expect((await call("pages.get", { params: { slug: "inconnue" } })).status).toBe(404);
    expect((await call("pages.get", { params: { slug: "Pas_Valide" } })).status).toBe(400);
    expect((await call("pages.upsert", { token: m.token, params: { slug: "x" }, body: info })).status).toBe(
      403,
    );
  });
});

/** Petit PNG 1×1 valide. */
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),
  (ch) => ch.charCodeAt(0),
);

describe("photos", () => {
  it("l'équipe envoie une photo, servie ensuite avec cache", async () => {
    const admin = await devLogin(call, "Admin Photo", "admin");
    const up = await call("uploads.create", {
      token: admin.token,
      body: PNG.buffer.slice(0) as ArrayBuffer,
      headers: { "content-type": "image/png" },
    });
    expect(up.status).toBe(200);
    expect(up.json.key).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(up.json.url).toMatch(new RegExp(`/media/${up.json.key}$`));

    const app = createApp();
    const res = await app.request(`/media/${up.json.key}`, {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("max-age=31536000");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);

    const etag = res.headers.get("etag") as string;
    const cached = await app.request(`/media/${up.json.key}`, { headers: { "if-none-match": etag } }, env);
    expect(cached.status).toBe(304);
  });

  it("refuse les mauvais formats, les fichiers trop lourds et les membres", async () => {
    const admin = await devLogin(call, "Admin Refus", "admin");
    const m = await devLogin(call, "Membre Photo");
    const send = (token: string, body: ArrayBuffer, type: string) =>
      call("uploads.create", { token, body, headers: { "content-type": type } });

    expect((await send(admin.token, PNG.buffer.slice(0) as ArrayBuffer, "image/gif")).status).toBe(400);
    // Content-Type JPEG mais contenu PNG.
    expect((await send(admin.token, PNG.buffer.slice(0) as ArrayBuffer, "image/jpeg")).status).toBe(400);
    expect((await send(admin.token, new ArrayBuffer(0), "image/png")).status).toBe(400);
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set([0xff, 0xd8, 0xff]);
    const tooBig = await send(admin.token, big.buffer, "image/jpeg");
    expect(tooBig.status).toBe(413);
    expect(tooBig.json.error.code).toBe("too_large");
    expect((await send(m.token, PNG.buffer.slice(0) as ArrayBuffer, "image/png")).status).toBe(403);
  });

  it("GET /media/:key : 404 pour une clé inconnue ou mal formée", async () => {
    const app = createApp();
    expect((await app.request(`/media/${crypto.randomUUID()}.jpg`, {}, env)).status).toBe(404);
    expect((await app.request("/media/..%2Fsecret", {}, env)).status).toBe(404);
  });
});
