/**
 * Envoi des notifications push par Firebase Cloud Messaging (API HTTP v1). Lot C.
 *
 * - `FcmClient` : jeton OAuth signé avec le compte de service (secret FCM_SERVICE_ACCOUNT), mis en cache,
 *   puis un appel `messages:send` par appareil.
 * - `PushNotifier` : implémente `Notifier`. Dédoublonne avec notification_log, choisit la langue de chaque
 *   membre, ajoute la catégorie iOS et le lien profond, supprime les jetons refusés (UNREGISTERED).
 * - Sans FCM_SERVICE_ACCOUNT (dev, tests), les envois sont seulement journalisés.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { importPKCS8, SignJWT } from "jose";
import type { Db } from "../db";
import { devices, notificationLog, users } from "../db/schema";
import type { Env } from "../env";
import type { Notifier, PushMessage, SendOptions } from "./index";

const FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const FCM_ENDPOINT = "https://fcm.googleapis.com";
/** D1 accepte au plus 100 paramètres liés par requête. */
const SQL_CHUNK = 90;
/** Envois FCM menés en parallèle. */
const SEND_CONCURRENCY = 10;

export interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

/** Charge utile pour un appareil, déjà dans la langue du destinataire. */
export interface DevicePush {
  title: string;
  body: string;
  data: Record<string, string>;
  /** Catégorie iOS qui porte les boutons de réponse (MINYAN_CALL, EVENT). */
  category?: string;
}

export type SendResult = "ok" | "unregistered" | "error";

export interface PushTransport {
  send(token: string, push: DevicePush): Promise<SendResult>;
}

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** Jetons OAuth en cache par compte de service, partagés entre les requêtes d'un même isolat. */
const oauthCache = new Map<string, { token: string; expiresAt: number }>();
/** Échanges OAuth en cours, pour que des envois parallèles partagent le même jeton. */
const inflight = new Map<string, Promise<string>>();

export function clearOAuthCache() {
  oauthCache.clear();
  inflight.clear();
}

export class FcmClient implements PushTransport {
  private readonly fetch: FetchFn;
  private readonly endpoint: string;
  private readonly clock: () => number;

  constructor(
    private readonly sa: ServiceAccount,
    opts: { fetch?: FetchFn; endpoint?: string; clock?: () => number } = {},
  ) {
    this.fetch = opts.fetch ?? ((input, init) => fetch(input, init));
    this.endpoint = opts.endpoint ?? FCM_ENDPOINT;
    this.clock = opts.clock ?? Date.now;
  }

  static fromEnv(env: Env, opts?: ConstructorParameters<typeof FcmClient>[1]): FcmClient | null {
    if (!env.FCM_SERVICE_ACCOUNT) return null;
    const sa = JSON.parse(env.FCM_SERVICE_ACCOUNT) as ServiceAccount;
    if (!sa.project_id || !sa.client_email || !sa.private_key) {
      throw new Error("FCM_SERVICE_ACCOUNT incomplet : project_id, client_email et private_key sont requis");
    }
    return new FcmClient(sa, opts);
  }

  /** Jeton d'accès Google, renouvelé une minute avant son expiration. Un seul échange à la fois. */
  async accessToken(): Promise<string> {
    const now = this.clock();
    const cached = oauthCache.get(this.sa.client_email);
    if (cached && cached.expiresAt - 60_000 > now) return cached.token;
    const pending = inflight.get(this.sa.client_email);
    if (pending) return pending;
    const p = this.fetchAccessToken(now).finally(() => inflight.delete(this.sa.client_email));
    inflight.set(this.sa.client_email, p);
    return p;
  }

  private async fetchAccessToken(now: number): Promise<string> {
    const tokenUri = this.sa.token_uri ?? "https://oauth2.googleapis.com/token";
    const key = await importPKCS8(this.sa.private_key, "RS256");
    const iat = Math.floor(now / 1000);
    const assertion = await new SignJWT({ scope: FCM_SCOPE })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(this.sa.client_email)
      .setAudience(tokenUri)
      .setIssuedAt(iat)
      .setExpirationTime(iat + 3600)
      .sign(key);

    const res = await this.fetch(tokenUri, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    });
    if (!res.ok) throw new Error(`OAuth Google : ${res.status} ${await res.text()}`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    oauthCache.set(this.sa.client_email, {
      token: json.access_token,
      expiresAt: now + json.expires_in * 1000,
    });
    return json.access_token;
  }

  async send(token: string, push: DevicePush): Promise<SendResult> {
    const body = JSON.stringify({ message: toFcmMessage(token, push) });
    const url = `${this.endpoint}/v1/projects/${this.sa.project_id}/messages:send`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json" },
        body,
      });
      if (res.ok) return "ok";
      // Jeton OAuth révoqué ou expiré plus tôt que prévu : un nouvel essai avec un jeton neuf.
      if (res.status === 401 && attempt === 0) {
        oauthCache.delete(this.sa.client_email);
        continue;
      }
      const text = await res.text();
      if (isUnregistered(res.status, text)) return "unregistered";
      console.error(`[fcm] envoi refusé : ${res.status} ${text.slice(0, 300)}`);
      return "error";
    }
    return "error";
  }
}

export function toFcmMessage(token: string, push: DevicePush) {
  return {
    token,
    notification: { title: push.title, body: push.body },
    data: push.data,
    apns: {
      payload: {
        aps: {
          sound: "default",
          ...(push.category ? { category: push.category } : {}),
        },
      },
    },
    android: { priority: "high" as const },
  };
}

/** FCM répond 404 UNREGISTERED (ou 400 sur un jeton mal formé) : l'appareil ne recevra plus rien. */
function isUnregistered(status: number, text: string): boolean {
  if (status !== 404 && status !== 400) return false;
  try {
    const err = (JSON.parse(text) as FcmError).error;
    if (err?.details?.some((d) => d.errorCode === "UNREGISTERED")) return true;
    if (status === 404 && err?.status === "NOT_FOUND") return true;
    return status === 400 && /registration token/i.test(err?.message ?? "");
  } catch {
    return false;
  }
}

interface FcmError {
  error?: { status?: string; message?: string; details?: { errorCode?: string }[] };
}

/** Sans compte de service : on journalise seulement (développement local, tests). */
export class LogTransport implements PushTransport {
  readonly sent: { token: string; push: DevicePush }[] = [];
  async send(token: string, push: DevicePush): Promise<SendResult> {
    this.sent.push({ token, push });
    console.log(`[fcm:log] ${push.data.kind ?? "message"} → …${token.slice(-6)} : ${push.title}`);
    return "ok";
  }
}

/** Catégorie iOS selon le type de contenu ; elle porte les boutons de réponse. */
export function categoryFor(kind: string | undefined): string | undefined {
  if (kind === "call") return "MINYAN_CALL";
  if (kind === "event") return "EVENT";
  return undefined;
}

/** Lien profond ouvert par l'app au toucher. */
export function deeplinkFor(data: Record<string, string> | undefined): string | undefined {
  if (!data) return undefined;
  if (data.deeplink) return data.deeplink;
  const path = { call: "calls", event: "events", request: "requests" }[data.kind ?? ""];
  return path && data.id ? `/${path}/${data.id}` : undefined;
}

export class PushNotifier implements Notifier {
  constructor(
    private readonly db: Db,
    private readonly transport: PushTransport,
    private readonly clock: () => number = Date.now,
  ) {}

  async send(userIds: readonly string[], msg: PushMessage, opts?: SendOptions): Promise<{ sent: number }> {
    if (opts?.dedupeKey && !(await this.claim(opts.dedupeKey))) return { sent: 0 };
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return { sent: 0 };

    const targets: { token: string; lang: "fr" | "en" }[] = [];
    for (let i = 0; i < ids.length; i += SQL_CHUNK) {
      const rows = await this.db
        .select({ token: devices.token, lang: users.lang })
        .from(devices)
        .innerJoin(users, eq(users.id, devices.userId))
        .where(and(inArray(devices.userId, ids.slice(i, i + SQL_CHUNK)), isNull(users.deletedAt)));
      targets.push(...rows);
    }

    const category = categoryFor(msg.data?.kind);
    const deeplink = deeplinkFor(msg.data);
    const data: Record<string, string> = {
      ...msg.data,
      ...(deeplink ? { deeplink } : {}),
      ...(category ? { category } : {}),
    };

    let sent = 0;
    let failed = 0;
    const dead: string[] = [];
    for (let i = 0; i < targets.length; i += SEND_CONCURRENCY) {
      const batch = targets.slice(i, i + SEND_CONCURRENCY);
      const results = await Promise.all(
        batch.map((t) =>
          this.transport
            .send(t.token, { title: msg.title[t.lang], body: msg.body[t.lang], data, category })
            .catch((err): SendResult => {
              console.error("[fcm] erreur d'envoi", err);
              return "error";
            }),
        ),
      );
      batch.forEach((t, j) => {
        if (results[j] === "ok") sent++;
        else if (results[j] === "unregistered") dead.push(t.token);
        else failed++;
      });
    }

    for (let i = 0; i < dead.length; i += SQL_CHUNK) {
      await this.db.delete(devices).where(inArray(devices.token, dead.slice(i, i + SQL_CHUNK)));
    }
    // Panne passagère (OAuth, FCM) : rien n'est parti. On libère la clé pour que le prochain passage réessaie.
    // Si au moins un appareil a reçu le message, la clé reste prise pour ne pas envoyer de doublon aux autres.
    if (opts?.dedupeKey && sent === 0 && failed > 0) await this.release(opts.dedupeKey);
    return { sent };
  }

  private async release(key: string) {
    await this.db.delete(notificationLog).where(eq(notificationLog.key, key));
  }

  /** Réserve la clé dans notification_log ; faux si un autre passage l'a déjà prise. */
  private async claim(key: string): Promise<boolean> {
    const rows = await this.db
      .insert(notificationLog)
      .values({ key, sentAt: this.clock() })
      .onConflictDoNothing()
      .returning({ key: notificationLog.key });
    return rows.length > 0;
  }
}

/** Fabrique branchée par setNotifierFactory (voir handlers/lot-c.ts). */
export function createPushNotifier(env: Env, db: Db): PushNotifier {
  return new PushNotifier(db, FcmClient.fromEnv(env) ?? new LogTransport());
}
