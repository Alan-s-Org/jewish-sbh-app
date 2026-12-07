import { env } from "cloudflare:workers";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { setAppleKeys } from "../src/auth/apple";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();

describe("connexion de développement", () => {
  it("crée un membre et ouvre une session", async () => {
    const { token, me } = await devLogin(call, "Moshe");
    expect(me.id).toMatch(/^[0-9a-f-]{36}$/);
    const r = await call("me.get", { token });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ name: "Moshe", role: "member", isTeam: false, needsOnboarding: false });
  });

  it("retrouve le même membre au second appel", async () => {
    const a = await devLogin(call, "Levi");
    const b = await devLogin(call, "levi");
    expect(b.me.id).toBe(a.me.id);
  });

  it("deux premières connexions simultanées donnent le même compte", async () => {
    const [a, b] = await Promise.all([
      call("auth.dev", { body: { name: "Simultané" } }),
      call("auth.dev", { body: { name: "Simultané" } }),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.json.me.id).toBe(b.json.me.id);
  });

  it("le Rav et les admins font partie de l'équipe", async () => {
    const { token } = await devLogin(call, "Rav Test", "rav");
    const r = await call("me.get", { token });
    expect(r.json).toMatchObject({ role: "rav", isTeam: true });
  });

  it("est refusée sans DEV_AUTH=1", async () => {
    const app = (await import("../src/app")).createApp();
    const off = await app.request(
      "/auth/dev",
      {
        method: "POST",
        body: JSON.stringify({ name: "X" }),
        headers: { "content-type": "application/json" },
      },
      { ...env, DEV_AUTH: "0" },
    );
    expect(off.status).toBe(404);
  });
});

describe("sessions", () => {
  it("401 sans jeton ou avec un jeton inconnu", async () => {
    expect((await call("me.get")).status).toBe(401);
    expect((await call("me.get", { token: "nope" })).status).toBe(401);
  });

  it("la déconnexion ferme la session", async () => {
    const { token } = await devLogin(call, "Sarah");
    expect((await call("auth.logout", { token })).status).toBe(200);
    expect((await call("me.get", { token })).status).toBe(401);
  });

  it("le jeton n'est pas stocké en clair", async () => {
    const { token } = await devLogin(call, "Rivka");
    const rows = await env.DB.prepare("select token_hash from sessions").all<{ token_hash: string }>();
    expect(rows.results.some((r) => r.token_hash === token)).toBe(false);
    expect(rows.results.every((r) => /^[0-9a-f]{64}$/.test(r.token_hash))).toBe(true);
  });
});

describe("Sign in with Apple", () => {
  let privateKey: CryptoKey;

  beforeAll(async () => {
    const pair = await generateKeyPair("RS256");
    privateKey = pair.privateKey;
    const jwk = { ...(await exportJWK(pair.publicKey)), kid: "test", alg: "RS256" };
    setAppleKeys(createLocalJWKSet({ keys: [jwk] }));
  });

  const appleToken = (claims: { sub: string; email?: string; aud?: string; iss?: string; exp?: number }) => {
    const nowS = Math.floor(Date.now() / 1000);
    return new SignJWT({ email: claims.email })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setSubject(claims.sub)
      .setIssuer(claims.iss ?? "https://appleid.apple.com")
      .setAudience(claims.aud ?? "com.jewishsbh.app")
      .setIssuedAt(nowS - 600)
      .setExpirationTime(claims.exp ?? nowS + 300)
      .sign(privateKey);
  };

  it("crée le compte avec le prénom transmis à la première connexion", async () => {
    const identityToken = await appleToken({ sub: "apple-1", email: "david@example.com" });
    const r = await call("auth.apple", { body: { identityToken, givenName: "David", familyName: "Cohen" } });
    expect(r.status).toBe(200);
    expect(r.json.me).toMatchObject({ name: "David Cohen", email: "david@example.com", role: "member" });

    const again = await call("auth.apple", { body: { identityToken: await appleToken({ sub: "apple-1" }) } });
    expect(again.json.me.id).toBe(r.json.me.id);
    expect(again.json.me.name).toBe("David Cohen");
  });

  it("sans prénom, l'app doit afficher l'écran de bienvenue", async () => {
    const identityToken = await appleToken({ sub: "apple-2" });
    const r = await call("auth.apple", { body: { identityToken } });
    expect(r.json.me.needsOnboarding).toBe(true);
  });

  it("donne le rôle Rav aux e-mails de RAV_EMAILS", async () => {
    const identityToken = await appleToken({
      sub: "apple-rav",
      email: "Rav@Example.com",
      aud: "com.jewishsbh.web",
    });
    const r = await call("auth.apple", { body: { identityToken } });
    expect(r.json.me).toMatchObject({ role: "rav", isTeam: true });
  });

  it("refuse un jeton expiré, une autre audience ou un autre émetteur", async () => {
    const expired = Math.floor(Date.now() / 1000) - 60;
    for (const bad of [{ aud: "com.autre.app" }, { iss: "https://evil.example" }, { exp: expired }]) {
      const identityToken = await appleToken({ sub: "apple-3", ...bad });
      expect((await call("auth.apple", { body: { identityToken } })).status).toBe(401);
    }
  });
});

describe("rôles et relais", () => {
  it("un relais a les droits équipe seulement pendant ses dates", async () => {
    const { token: ravToken, me: rav } = await devLogin(call, "Rav Relais", "rav");
    const { token, me } = await devLogin(call, "Bo'hour");
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const insert = (id: string, start: number, end: number) =>
      env.DB.prepare(
        "insert into relays (id, user_id, starts_at, ends_at, created_by, created_at) values (?, ?, ?, ?, ?, ?)",
      )
        .bind(id, me.id, start, end, rav.id, now)
        .run();

    await insert("0193a000-0000-7000-8000-00000000aaa1", now - 10 * day, now - day);
    expect((await call("me.get", { token })).json.isTeam).toBe(false);
    expect((await call("directory.list", { token })).status).toBe(403);

    await insert("0193a000-0000-7000-8000-00000000aaa2", now - day, now + day);
    const r = await call("me.get", { token });
    expect(r.json).toMatchObject({ isTeam: true, role: "member" });
    expect(r.json.relayUntil).toBe(now + day);
    // Équipe, donc la route passe le contrôle d'accès (501 tant que le Lot D n'est pas livré).
    expect((await call("directory.list", { token })).status).toBe(501);
    // Mais les routes du Rav restent fermées.
    expect((await call("audit.list", { token })).status).toBe(403);
    expect((await call("audit.list", { token: ravToken })).status).toBe(501);
  });
});
