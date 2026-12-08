import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "../src/db";
import { devices } from "../src/db/schema";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();
const db = getDb(env.DB);
const TOKEN = "fcm-token:APA91bExample_1234567890";

const rowFor = (token: string) => db.select().from(devices).where(eq(devices.token, token)).get();

describe("POST /devices", () => {
  it("401 sans session", async () => {
    const r = await call("devices.register", { body: { token: TOKEN, platform: "ios" } });
    expect(r.status).toBe(401);
  });

  it("enregistre le jeton du membre connecté", async () => {
    const { token, me } = await devLogin(call, "Device Owner");
    const r = await call("devices.register", { token, body: { token: TOKEN, platform: "ios" } });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });
    expect(await rowFor(TOKEN)).toMatchObject({ userId: me.id, platform: "ios" });
  });

  it("un second enregistrement du même jeton ne crée pas de doublon et le rattache au dernier membre", async () => {
    const a = await devLogin(call, "Phone A");
    const b = await devLogin(call, "Phone B");
    const tok = "fcm-token-shared-0987654321";
    await call("devices.register", { token: a.token, body: { token: tok, platform: "ios" } });
    await call("devices.register", { token: a.token, body: { token: tok, platform: "ios" } });
    await call("devices.register", { token: b.token, body: { token: tok, platform: "android" } });
    const rows = await db.select().from(devices).where(eq(devices.token, tok));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: b.me.id, platform: "android" });
  });

  it("refuse un corps invalide", async () => {
    const { token } = await devLogin(call, "Device Owner");
    const r = await call("devices.register", { token, body: { token: "court", platform: "ios" } });
    expect(r.status).toBe(400);
    const r2 = await call("devices.register", { token, body: { token: TOKEN, platform: "symbian" } });
    expect(r2.status).toBe(400);
  });
});

describe("DELETE /devices/:token", () => {
  it("oublie le jeton du membre", async () => {
    const { token } = await devLogin(call, "Forget Me");
    const tok = "fcm-token-to-forget-1234567";
    await call("devices.register", { token, body: { token: tok, platform: "ios" } });
    const r = await call("devices.unregister", { token, params: { token: tok } });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });
    expect(await rowFor(tok)).toBeUndefined();
  });

  it("ne touche pas au jeton d'un autre membre et reste idempotent", async () => {
    const owner = await devLogin(call, "Owner");
    const other = await devLogin(call, "Other");
    const tok = "fcm-token-not-yours-12345";
    await call("devices.register", { token: owner.token, body: { token: tok, platform: "ios" } });
    const r = await call("devices.unregister", { token: other.token, params: { token: tok } });
    expect(r.status).toBe(200);
    expect(await rowFor(tok)).toMatchObject({ userId: owner.me.id });
    const again = await call("devices.unregister", {
      token: other.token,
      params: { token: "inconnu-1234567890" },
    });
    expect(again.status).toBe(200);
  });

  it("accepte un jeton FCM avec deux-points dans le chemin", async () => {
    const { token } = await devLogin(call, "Colon");
    await call("devices.register", { token, body: { token: TOKEN, platform: "ios" } });
    const r = await call("devices.unregister", { token, params: { token: TOKEN } });
    expect(r.status).toBe(200);
    expect(await rowFor(TOKEN)).toBeUndefined();
  });
});
