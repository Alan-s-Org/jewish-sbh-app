import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { exportPKCS8, exportSPKI, generateKeyPair, importSPKI, jwtVerify } from "jose";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "../src/db";
import { devices, notificationLog, users } from "../src/db/schema";
import { clearOAuthCache, FcmClient, PushNotifier, type ServiceAccount } from "../src/notify/fcm";
import { createNotifier } from "../src/notify/index";
import { makeClient } from "./helpers";

const db = getDb(env.DB);
const TOKEN_URI = "https://oauth.test/token";
const ENDPOINT = "https://fcm.test";

interface FakeCall {
  url: string;
  headers: Record<string, string>;
  body: string;
}

/**
 * Faux serveur FCM + OAuth Google. `fcmReply` choisit la réponse par jeton d'appareil.
 */
function fakeServer(publicKey: CryptoKey, fcmReply: (token: string) => Response = () => Response.json({})) {
  const calls: FakeCall[] = [];
  let issued = 0;
  const fetch = async (input: string, init?: RequestInit) => {
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const body = String(init?.body ?? "");
    calls.push({ url: input, headers, body });
    if (input === TOKEN_URI) {
      const assertion = new URLSearchParams(body).get("assertion") ?? "";
      // Horloge du test parfois avancée : on vérifie la signature, pas l'expiration.
      const { payload } = await jwtVerify(assertion, publicKey, {
        audience: TOKEN_URI,
        currentDate: new Date(0),
      });
      expect(payload).toMatchObject({
        iss: "push@sbh.iam.gserviceaccount.com",
        scope: "https://www.googleapis.com/auth/firebase.messaging",
      });
      issued++;
      return Response.json({ access_token: `ya29.token-${issued}`, expires_in: 3600 });
    }
    if (input === `${ENDPOINT}/v1/projects/sbh-test/messages:send`) {
      if (headers.authorization !== `Bearer ya29.token-${issued}`) return new Response("", { status: 401 });
      const { message } = JSON.parse(body) as { message: { token: string } };
      return fcmReply(message.token);
    }
    return new Response("inattendu", { status: 500 });
  };
  return {
    fetch,
    calls,
    sends: () => calls.filter((c) => c.url.startsWith(ENDPOINT)).map((c) => JSON.parse(c.body).message),
    get issued() {
      return issued;
    },
  };
}

let sa: ServiceAccount;
let publicKey: CryptoKey;

beforeAll(async () => {
  const keys = await generateKeyPair("RS256", { extractable: true });
  publicKey = await importSPKI(await exportSPKI(keys.publicKey), "RS256");
  sa = {
    project_id: "sbh-test",
    client_email: "push@sbh.iam.gserviceaccount.com",
    private_key: await exportPKCS8(keys.privateKey),
    token_uri: TOKEN_URI,
  };
});

async function addUser(id: string, lang: "fr" | "en", tokens: string[], deleted = false) {
  await db.insert(users).values({
    id,
    name: id,
    lang,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: deleted ? 1 : null,
  });
  for (const token of tokens) {
    await db.insert(devices).values({ token, userId: id, platform: "ios", createdAt: 0, lastSeenAt: 0 });
  }
}

beforeEach(async () => {
  clearOAuthCache();
  await db.delete(devices);
  await db.delete(notificationLog);
  await db.delete(users);
});

const callMsg = {
  title: { fr: "Min'ha · 18h30", en: "Mincha · 6:30 PM" },
  body: { fr: "Il manque 3 personnes", en: "We need 3 more" },
  data: { kind: "call", id: "call-1" },
};

describe("FcmClient + PushNotifier", () => {
  it("envoie à chaque appareil, dans la langue du membre, avec catégorie iOS et lien profond", async () => {
    await addUser("u-fr", "fr", ["tok-fr-1", "tok-fr-2"]);
    await addUser("u-en", "en", ["tok-en-1"]);
    const server = fakeServer(publicKey);
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));

    const r = await notifier.send(["u-fr", "u-en"], callMsg);
    expect(r).toEqual({ sent: 3 });
    expect(server.issued).toBe(1); // jeton OAuth mis en cache

    const sends = server.sends();
    const fr = sends.find((m) => m.token === "tok-fr-1");
    const en = sends.find((m) => m.token === "tok-en-1");
    expect(fr.notification).toEqual({ title: "Min'ha · 18h30", body: "Il manque 3 personnes" });
    expect(en.notification).toEqual({ title: "Mincha · 6:30 PM", body: "We need 3 more" });
    expect(fr.apns.payload.aps.category).toBe("MINYAN_CALL");
    expect(fr.data).toMatchObject({
      kind: "call",
      id: "call-1",
      deeplink: "/calls/call-1",
      category: "MINYAN_CALL",
    });
  });

  it("catégorie EVENT pour un événement, aucune pour un message simple", async () => {
    await addUser("u1", "fr", ["tok-1"]);
    const server = fakeServer(publicKey);
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    await notifier.send(["u1"], { ...callMsg, data: { kind: "event", id: "ev-9" } });
    await notifier.send(["u1"], { ...callMsg, data: { kind: "announcement" } });
    const [ev, ann] = server.sends();
    expect(ev.apns.payload.aps.category).toBe("EVENT");
    expect(ev.data.deeplink).toBe("/events/ev-9");
    expect(ann.apns.payload.aps.category).toBeUndefined();
  });

  it("supprime les jetons refusés (UNREGISTERED) et garde les autres", async () => {
    await addUser("u1", "fr", ["tok-dead", "tok-alive"]);
    const server = fakeServer(publicKey, (token) =>
      token === "tok-dead"
        ? Response.json(
            {
              error: {
                code: 404,
                status: "NOT_FOUND",
                message: "Requested entity was not found.",
                details: [
                  {
                    "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError",
                    errorCode: "UNREGISTERED",
                  },
                ],
              },
            },
            { status: 404 },
          )
        : Response.json({ name: "projects/sbh-test/messages/1" }),
    );
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    expect(await notifier.send(["u1"], callMsg)).toEqual({ sent: 1 });
    const left = await db.select().from(devices).where(eq(devices.userId, "u1"));
    expect(left.map((d) => d.token)).toEqual(["tok-alive"]);
  });

  it("une erreur passagère (500) ne supprime pas le jeton", async () => {
    await addUser("u1", "fr", ["tok-1"]);
    const server = fakeServer(publicKey, () => new Response("oops", { status: 503 }));
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    expect(await notifier.send(["u1"], callMsg)).toEqual({ sent: 0 });
    expect(await db.select().from(devices)).toHaveLength(1);
  });

  it("renouvelle le jeton OAuth à l'expiration et après un 401", async () => {
    await addUser("u1", "fr", ["tok-1"]);
    const server = fakeServer(publicKey);
    let now = Date.now();
    const client = new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT, clock: () => now });
    const notifier = new PushNotifier(db, client);
    await notifier.send(["u1"], callMsg);
    await notifier.send(["u1"], callMsg);
    expect(server.issued).toBe(1);
    now += 3600_000; // expiré
    await notifier.send(["u1"], callMsg);
    expect(server.issued).toBe(2);

    // Le serveur oublie le jeton en cours : 401, nouveau jeton, nouvel essai réussi.
    const stale = fakeServer(publicKey);
    const client2 = new FcmClient(sa, { fetch: stale.fetch, endpoint: ENDPOINT, clock: () => now });
    expect(await new PushNotifier(db, client2).send(["u1"], callMsg)).toEqual({ sent: 1 });
    expect(stale.issued).toBe(1);
  });

  it("ignore les membres supprimés et les doublons d'ids", async () => {
    await addUser("u1", "fr", ["tok-1"]);
    await addUser("gone", "fr", ["tok-gone"], true);
    const server = fakeServer(publicKey);
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    expect(await notifier.send(["u1", "u1", "gone"], callMsg)).toEqual({ sent: 1 });
  });

  it("dédoublonne avec notification_log, même sur deux envois simultanés", async () => {
    await addUser("u1", "fr", ["tok-1"]);
    const server = fakeServer(publicKey);
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    const results = await Promise.all([
      notifier.send(["u1"], callMsg, { dedupeKey: "k1" }),
      notifier.send(["u1"], callMsg, { dedupeKey: "k1" }),
    ]);
    expect(results.map((r) => r.sent).sort()).toEqual([0, 1]);
    expect(await notifier.send(["u1"], callMsg, { dedupeKey: "k1" })).toEqual({ sent: 0 });
    expect(server.sends()).toHaveLength(1);
  });

  it("une panne complète libère la clé : le passage suivant réessaie", async () => {
    await addUser("u1", "fr", ["tok-1"]);
    let down = true;
    const server = fakeServer(publicKey, () =>
      down ? new Response("unavailable", { status: 503 }) : Response.json({}),
    );
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    expect(await notifier.send(["u1"], callMsg, { dedupeKey: "k-retry" })).toEqual({ sent: 0 });
    expect(await db.select().from(notificationLog)).toHaveLength(0);
    down = false;
    expect(await notifier.send(["u1"], callMsg, { dedupeKey: "k-retry" })).toEqual({ sent: 1 });
    expect(await notifier.send(["u1"], callMsg, { dedupeKey: "k-retry" })).toEqual({ sent: 0 });
  });

  it("un échec partiel garde la clé pour ne pas renvoyer aux appareils déjà servis", async () => {
    await addUser("u1", "fr", ["tok-ok", "tok-ko"]);
    const server = fakeServer(publicKey, (token) =>
      token === "tok-ko" ? new Response("oops", { status: 500 }) : Response.json({}),
    );
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    expect(await notifier.send(["u1"], callMsg, { dedupeKey: "k-partial" })).toEqual({ sent: 1 });
    expect(await db.select().from(notificationLog)).toHaveLength(1);
  });

  it("envoie plus de 100 destinataires (requêtes D1 découpées)", async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `bulk-${i}`);
    for (const id of ids) await addUser(id, "en", [`tok-${id}`]);
    const server = fakeServer(publicKey);
    const notifier = new PushNotifier(db, new FcmClient(sa, { fetch: server.fetch, endpoint: ENDPOINT }));
    expect(await notifier.send(ids, callMsg)).toEqual({ sent: 150 });
  });
});

describe("branchement", () => {
  it("l'API utilise PushNotifier une fois le Lot C chargé", () => {
    makeClient(); // charge app.ts, donc handlers/lot-c.ts
    expect(createNotifier(env, db)).toBeInstanceOf(PushNotifier);
  });

  it("FcmClient.fromEnv : null sans secret, erreur si le secret est incomplet", () => {
    expect(FcmClient.fromEnv({ ...env, FCM_SERVICE_ACCOUNT: undefined })).toBeNull();
    expect(() => FcmClient.fromEnv({ ...env, FCM_SERVICE_ACCOUNT: '{"project_id":"x"}' })).toThrow(
      /incomplet/,
    );
    expect(FcmClient.fromEnv({ ...env, FCM_SERVICE_ACCOUNT: JSON.stringify(sa) })).toBeInstanceOf(FcmClient);
  });
});
