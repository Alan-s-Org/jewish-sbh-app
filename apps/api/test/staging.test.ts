import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setAccessKeys } from "../src/auth/access";
import staging, { type StagingEnv } from "../src/staging";

const TEAM = "https://equipe.cloudflareaccess.example";
const AUD = "aud-du-staging";

let sign: (claims?: { aud?: string; iss?: string }) => Promise<string>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "test", alg: "RS256" };
  setAccessKeys(createLocalJWKSet({ keys: [jwk] }));
  sign = ({ aud = AUD, iss = TEAM } = {}) =>
    new SignJWT({ type: "app" })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(iss)
      .setAudience(aud)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
});

afterAll(() => setAccessKeys(null));

/** Appelle le Worker de staging en mémoire ; ASSETS est remplacé par un faux qui dit quel chemin il a servi. */
async function call(path: string, init: RequestInit = {}, vars: Partial<StagingEnv> = {}) {
  const assets = { fetch: async (r: Request) => new Response(`fichier ${new URL(r.url).pathname}`) };
  const full = {
    ...env,
    ASSETS: assets as unknown as Fetcher,
    ACCESS_TEAM_DOMAIN: TEAM,
    ACCESS_AUD: AUD,
    ...vars,
  } as StagingEnv;
  const ctx = createExecutionContext();
  const res = await staging.fetch(
    new Request(`https://staging.example${path}`, init) as Parameters<typeof staging.fetch>[0],
    full,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

const withAccess = async (claims?: { aud?: string; iss?: string }) => ({
  "cf-access-jwt-assertion": await sign(claims),
});

describe("Worker de staging", () => {
  it("sert l'app web hors de /api", async () => {
    expect(await (await call("/")).text()).toBe("fichier /");
    expect(await (await call("/calls/123")).text()).toBe("fichier /calls/123");
    // « /apiculture » n'est pas l'API.
    expect(await (await call("/apiculture")).text()).toBe("fichier /apiculture");
  });

  it("refuse l'API à une requête qui n'est pas passée par Cloudflare Access", async () => {
    const res = await call("/api/health");
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "forbidden" } });
  });

  it("refuse un jeton Access d'une autre application ou d'une autre équipe", async () => {
    expect((await call("/api/health", { headers: await withAccess({ aud: "autre-app" }) })).status).toBe(403);
    expect(
      (await call("/api/health", { headers: await withAccess({ iss: "https://ailleurs.example" }) })).status,
    ).toBe(403);
    expect(
      (await call("/api/health", { headers: { "cf-access-jwt-assertion": "n'importe quoi" } })).status,
    ).toBe(403);
  });

  it("reste fermé si Access n'est pas configuré sur le Worker", async () => {
    const headers = await withAccess();
    expect((await call("/api/health", { headers }, { ACCESS_AUD: "" })).status).toBe(403);
    expect((await call("/api/health", { headers }, { ACCESS_TEAM_DOMAIN: undefined })).status).toBe(403);
  });

  it("passe à l'API, sans le préfixe, une requête acceptée par Access", async () => {
    const headers = await withAccess();
    const health = await call("/api/health", { headers });
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ ok: true });

    // La connexion de test fonctionne derrière Access, et la session de l'app s'ajoute au jeton Access.
    const login = await call("/api/auth/dev", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ name: "Staging" }),
    });
    expect(login.status).toBe(200);
    const { token } = (await login.json()) as { token: string };
    const me = await call("/api/me", { headers: { ...headers, authorization: `Bearer ${token}` } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ name: "Staging" });

    const unknown = await call("/api/cette-route-n-existe-pas", { headers });
    expect(unknown.status).toBe(404);
  });
});
