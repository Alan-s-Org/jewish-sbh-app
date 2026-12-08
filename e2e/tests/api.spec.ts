import { apiUrl, bearer, devLogin, expect, hasApi, sameOrigin, test } from "../support/fixtures";
import { target } from "../support/target";

// L'API vue de l'extérieur, par HTTP : Worker, base D1, sessions, CORS.
test.describe("API", () => {
  test.skip(!hasApi, "pas d'API en mode mock");

  test("répond sur /health", async ({ request }) => {
    const res = await request.get(apiUrl("/health"));
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test("renvoie une erreur au format du contrat pour une route inconnue", async ({ request }) => {
    const res = await request.get(apiUrl("/cette-route-n-existe-pas"));
    expect(res.status()).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });

  test("autorise l'app web en CORS, et elle seule", async ({ request }) => {
    test.skip(sameOrigin, "app web et API à la même adresse (staging) : pas de CORS entre elles");
    const preflight = (origin: string) =>
      request.fetch(apiUrl("/me"), {
        method: "OPTIONS",
        headers: {
          origin,
          "access-control-request-method": "GET",
          "access-control-request-headers": "authorization",
        },
      });
    const ok = await preflight(target.webUrl);
    expect(ok.headers()["access-control-allow-origin"]).toBe(target.webUrl);
    expect(ok.headers()["access-control-allow-headers"]?.toLowerCase()).toContain("authorization");

    const other = await preflight("https://ailleurs.example");
    expect(other.headers()["access-control-allow-origin"]).toBeUndefined();
  });

  test("refuse /me sans session", async ({ request }) => {
    const res = await request.get(apiUrl("/me"));
    expect(res.status()).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "unauthorized" } });
  });

  test("ouvre une session, la relit en base, puis la ferme", async ({ request }) => {
    const { token, me } = await devLogin(request, "E2E Membre");
    expect(me).toMatchObject({ name: "E2E Membre", role: "member", isTeam: false });

    const again = await request.get(apiUrl("/me"), { headers: bearer(token) });
    expect(again.status()).toBe(200);
    expect(await again.json()).toMatchObject({ id: me.id, name: "E2E Membre" });

    const logout = await request.post(apiUrl("/auth/logout"), { headers: bearer(token) });
    expect(logout.status()).toBe(200);
    const after = await request.get(apiUrl("/me"), { headers: bearer(token) });
    expect(after.status()).toBe(401);
  });

  test("réserve les routes du Rav au Rav", async ({ request }) => {
    const anonymous = await request.get(apiUrl("/users"));
    expect(anonymous.status()).toBe(401);

    const member = await devLogin(request, "E2E Membre");
    const forbidden = await request.get(apiUrl("/users"), { headers: bearer(member.token) });
    expect(forbidden.status()).toBe(403);

    const rav = await devLogin(request, "E2E Rav", "rav");
    expect(rav.me).toMatchObject({ role: "rav", isTeam: true });
    const allowed = await request.get(apiUrl("/users"), { headers: bearer(rav.token) });
    // 200 une fois le Lot D livré, 501 avant : dans les deux cas l'accès est accordé.
    expect([200, 501]).toContain(allowed.status());
  });
});
