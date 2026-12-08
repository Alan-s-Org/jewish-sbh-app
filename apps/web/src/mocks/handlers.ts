import {
  activeRelayEnd,
  type Call,
  type ErrorCode,
  type Event,
  hasAccess,
  isTeam,
  type Me,
  MINYAN_SIZE,
  type Page,
  type RavRequest,
  type RouteBody,
  type RouteDef,
  type RouteId,
  type RouteParams,
  type RouteQuery,
  type RouteResponse,
  routes,
  type UserRef,
} from "@sbh/shared";
import { type HttpHandler, HttpResponse, http } from "msw";
import { API_BASE } from "../lib/api";
import {
  type MockCall,
  type MockDb,
  type MockEvent,
  type MockPage,
  type MockRequest,
  type MockUser,
  mockDb,
  newId,
} from "./db";

/**
 * Faux serveur qui répond selon le contrat (`packages/shared/src/routes.ts`).
 *
 * Pour chaque route : vérifie la session et le niveau d'accès, valide chemin, paramètres et corps
 * avec les schémas zod du contrat, appelle le résolveur ci-dessous, puis valide la réponse.
 * Une réponse qui ne respecte pas le contrat lève une erreur : les mocks ne peuvent pas dériver.
 *
 * Les lots G et H peuvent surcharger une route dans un test avec `server.use(...)`.
 */

export class MockError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  too_large: 413,
  not_implemented: 501,
  internal: 500,
};

const notFound = (what: string) => new MockError("not_found", `${what} introuvable`);

interface Ctx<K extends RouteId> {
  params: RouteParams<K>;
  query: RouteQuery<K>;
  body: RouteBody<K>;
  /** Jamais null hors des routes publiques. */
  user: MockUser;
  me: Me;
  db: MockDb;
  now: number;
  request: Request;
}

type Resolver<K extends RouteId> = (ctx: Ctx<K>) => RouteResponse<K> | Promise<RouteResponse<K>>;

// ── Jetons de session ─────────────────────────────────────────

/** Le jeton porte l'identité, pour que la session survive au rechargement de la page. */
export function mockToken(u: Pick<MockUser, "id" | "name" | "role">) {
  const json = JSON.stringify({ id: u.id, name: u.name, role: u.role });
  return `mock.${btoa(String.fromCharCode(...new TextEncoder().encode(json)))}`;
}

function userFromToken(db: MockDb, token: string): MockUser | null {
  if (!token.startsWith("mock.")) return null;
  try {
    const bytes = Uint8Array.from(atob(token.slice(5)), (c) => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes)) as Pick<MockUser, "id" | "name" | "role">;
    const found = db.users.find((u) => u.id === data.id);
    if (found) return found;
    const u = blankUser(data.id, data.name, data.role);
    db.users.push(u);
    return u;
  } catch {
    return null;
  }
}

function blankUser(id: string, name: string, role: MockUser["role"]): MockUser {
  return {
    id,
    name,
    email: null,
    phone: null,
    lang: "fr",
    role,
    resident: false,
    neighborhood: null,
    directoryConsent: false,
    onIslandUntil: null,
    arrivalAt: null,
    departureAt: null,
    needsOnboarding: name.trim() === "",
    createdAt: Date.now(),
  };
}

// ── Conversions vers les schémas du contrat ───────────────────

const ref = (db: MockDb, id: string): UserRef => ({
  id,
  name: db.users.find((u) => u.id === id)?.name ?? "?",
});

function relaysOf(db: MockDb, userId: string) {
  return db.relays.filter((r) => r.userId === userId);
}

function userIsTeam(db: MockDb, u: MockUser, now: number) {
  return isTeam(u.role, relaysOf(db, u.id), now);
}

function onIsland(u: MockUser, now: number) {
  if (u.resident) return true;
  if (u.onIslandUntil !== null && u.onIslandUntil > now) return true;
  return u.arrivalAt !== null && u.departureAt !== null && u.arrivalAt <= now && now < u.departureAt;
}

export function toMe(db: MockDb, u: MockUser, now: number): Me {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    lang: u.lang,
    role: u.role,
    isTeam: userIsTeam(db, u, now),
    relayUntil: activeRelayEnd(relaysOf(db, u.id), now),
    resident: u.resident,
    neighborhood: u.neighborhood,
    directoryConsent: u.directoryConsent,
    onIsland: onIsland(u, now),
    onIslandUntil: u.onIslandUntil,
    arrivalAt: u.arrivalAt,
    departureAt: u.departureAt,
    needsOnboarding: u.name.trim() === "",
    createdAt: u.createdAt,
  };
}

function toCall(db: MockDb, c: MockCall, viewer: MockUser): Call {
  const yes = c.responses.filter((r) => r.answer === "yes");
  return {
    id: c.id,
    prayer: c.prayer,
    prayerLabel: c.prayerLabel,
    startsAt: c.startsAt,
    place: c.place,
    note: c.note,
    kaddish: c.kaddish,
    status: c.status,
    createdBy: ref(db, c.createdById),
    requestId: c.requestId,
    yesCount: yes.length,
    noCount: c.responses.length - yes.length,
    attendees: yes.map((r) => ref(db, r.userId)),
    myAnswer: c.responses.find((r) => r.userId === viewer.id)?.answer ?? null,
    confirmedAt: c.confirmedAt,
    createdAt: c.createdAt,
  };
}

function toEvent(db: MockDb, e: MockEvent, viewer: MockUser, now: number): Event {
  const count = (a: string) => e.responses.filter((r) => r.answer === a).length;
  const team = userIsTeam(db, viewer, now);
  let dedication: Event["dedication"] = null;
  if (e.dedication) {
    const mine = e.dedication.byId === viewer.id;
    if (team || mine || e.dedication.status === "approved") {
      dedication = {
        text: e.dedication.text,
        status: e.dedication.status,
        by: team || mine ? ref(db, e.dedication.byId) : null,
      };
    }
  }
  return {
    id: e.id,
    title: e.title,
    body: e.body,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    place: e.place,
    imageKey: e.imageKey,
    imageUrl: e.imageKey ? `${API_BASE}/media/${encodeURIComponent(e.imageKey)}` : null,
    counts: { yes: count("yes"), maybe: count("maybe"), no: count("no") },
    myAnswer: e.responses.find((r) => r.userId === viewer.id)?.answer ?? null,
    dedication,
    requestId: e.requestId,
    createdBy: ref(db, e.createdById),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

function toRequest(db: MockDb, r: MockRequest, viewer: MockUser, now: number): RavRequest {
  const { requesterId, handledById, ...rest } = r;
  const requester = db.users.find((u) => u.id === requesterId);
  return {
    ...rest,
    requester: ref(db, requesterId),
    requesterPhone: userIsTeam(db, viewer, now) ? (requester?.phone ?? null) : null,
    handledBy: handledById ? ref(db, handledById) : null,
  };
}

function toPage(db: MockDb, p: MockPage): Page {
  const { updatedById, ...rest } = p;
  return { ...rest, updatedBy: updatedById ? ref(db, updatedById) : null };
}

function audit(db: MockDb, actor: MockUser, action: string, target: string | null, now: number) {
  db.audit.unshift({ id: newId(), actorId: actor.id, action, target, createdAt: now });
}

function findCall(db: MockDb, id: string) {
  const c = db.calls.find((x) => x.id === id);
  if (!c) throw notFound("Appel");
  return c;
}

function findEvent(db: MockDb, id: string) {
  const e = db.events.find((x) => x.id === id);
  if (!e) throw notFound("Événement");
  return e;
}

function findRequest(db: MockDb, id: string) {
  const r = db.requests.find((x) => x.id === id);
  if (!r) throw notFound("Demande");
  return r;
}

function createCall(
  db: MockDb,
  by: MockUser,
  input: RouteBody<"calls.create">,
  now: number,
  requestId: string | null,
) {
  const c: MockCall = {
    id: newId(),
    prayer: input.prayer,
    prayerLabel: input.prayerLabel ?? null,
    startsAt: input.startsAt,
    place: input.place,
    note: input.note,
    kaddish: input.kaddish,
    status: "open",
    createdById: by.id,
    requestId,
    responses: [],
    confirmedAt: null,
    createdAt: now,
  };
  db.calls.unshift(c);
  audit(db, by, "calls.create", c.id, now);
  return c;
}

function createEvent(
  db: MockDb,
  by: MockUser,
  input: RouteBody<"events.create">,
  now: number,
  requestId: string | null,
) {
  const e: MockEvent = {
    id: newId(),
    title: input.title,
    body: input.body,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    place: input.place,
    imageKey: input.imageKey,
    responses: [],
    dedication: null,
    requestId,
    createdById: by.id,
    createdAt: now,
    updatedAt: now,
  };
  db.events.push(e);
  db.events.sort((a, b) => a.startsAt - b.startsAt);
  audit(db, by, "events.create", e.id, now);
  return e;
}

const ok = { ok: true } as const;
const DAY = 24 * 60 * 60 * 1000;

// ── Résolveurs : un par route du contrat (TypeScript vérifie qu'aucune ne manque) ──

export const resolvers: { [K in RouteId]: Resolver<K> } = {
  "auth.apple": ({ body, db, now }) => {
    // Le faux serveur accepte n'importe quel jeton : même jeton, même membre.
    const id = `00000000-0000-7000-9000-${hash12(body.identityToken)}`;
    let u = db.users.find((x) => x.id === id);
    if (!u) {
      const name = [body.givenName, body.familyName].filter(Boolean).join(" ");
      u = blankUser(id, name, "member");
      if (body.lang) u.lang = body.lang;
      db.users.push(u);
    }
    return { token: mockToken(u), expiresAt: now + 30 * DAY, me: toMe(db, u, now) };
  },
  "auth.dev": ({ body, db, now }) => {
    let u = db.users.find((x) => x.name.toLowerCase() === body.name.toLowerCase());
    if (!u) {
      u = blankUser(newId(), body.name, body.role ?? "member");
      db.users.push(u);
    }
    if (body.role) u.role = body.role;
    if (body.lang) u.lang = body.lang;
    return { token: mockToken(u), expiresAt: now + 30 * DAY, me: toMe(db, u, now) };
  },
  "auth.logout": () => ok,

  "me.get": ({ me }) => me,
  "me.update": ({ body, user, db, now }) => {
    for (const [k, v] of Object.entries(body)) {
      if (v !== undefined) (user as unknown as Record<string, unknown>)[k] = v;
    }
    if (user.departureAt !== null && user.arrivalAt !== null && user.departureAt < user.arrivalAt) {
      throw new MockError("bad_request", "La date de départ doit suivre la date d'arrivée");
    }
    return toMe(db, user, now);
  },
  "me.delete": ({ user, db }) => {
    db.users = db.users.filter((u) => u.id !== user.id);
    return ok;
  },
  "me.location": ({ body, user, now }) => {
    const inside = body.lat >= 17.86 && body.lat <= 17.97 && body.lng >= -62.96 && body.lng <= -62.78;
    if (inside) user.onIslandUntil = now + 3 * DAY;
    return { onIsland: onIsland(user, now), onIslandUntil: user.onIslandUntil };
  },

  "calls.list": ({ db, user, now }) => ({
    calls: db.calls
      .filter((c) => c.status !== "cancelled" && c.startsAt > now - 2 * 60 * 60 * 1000)
      .sort((a, b) => a.startsAt - b.startsAt)
      .map((c) => toCall(db, c, user)),
  }),
  "calls.get": ({ db, user, params }) => toCall(db, findCall(db, params.id), user),
  "calls.create": ({ db, user, body, now }) => toCall(db, createCall(db, user, body, now, null), user),
  "calls.cancel": ({ db, user, params, now }) => {
    const c = findCall(db, params.id);
    c.status = "cancelled";
    audit(db, user, "calls.cancel", c.id, now);
    return toCall(db, c, user);
  },
  "calls.respond": ({ db, user, params, body, now }) => {
    const c = findCall(db, params.id);
    if (c.status === "cancelled") throw new MockError("conflict", "Appel annulé");
    c.responses = c.responses.filter((r) => r.userId !== user.id);
    c.responses.push({ userId: user.id, answer: body.answer, at: now });
    const yes = c.responses.filter((r) => r.answer === "yes").length;
    if (c.status === "open" && yes >= MINYAN_SIZE) {
      c.status = "confirmed";
      c.confirmedAt = now;
    }
    return toCall(db, c, user);
  },
  "calls.suggestions": ({ db, params, now }) => {
    const c = findCall(db, params.id);
    const answered = new Set(c.responses.map((r) => r.userId));
    return {
      suggestions: db.users
        .filter((u) => !answered.has(u.id) && onIsland(u, now))
        .map((u) => ({
          user: ref(db, u.id),
          phone: u.phone,
          yesCount90d: db.calls.filter((x) =>
            x.responses.some((r) => r.userId === u.id && r.answer === "yes"),
          ).length,
          lastYesAt: null,
        })),
    };
  },
  "arrivals.list": ({ db, now }) => ({
    arrivals: db.users
      .filter((u) => u.arrivalAt !== null && u.arrivalAt >= now - DAY && u.arrivalAt <= now + 14 * DAY)
      .map((u) => ({
        user: { id: u.id, name: u.name, phone: u.phone },
        arrivalAt: u.arrivalAt ?? 0,
        departureAt: u.departureAt,
      })),
  }),

  "requests.list": ({ db, user, me, query, now }) => ({
    requests: db.requests
      .filter((r) => (query.scope === "inbox" && me.isTeam) || r.requesterId === user.id)
      .filter((r) => !query.status || r.status === query.status)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => toRequest(db, r, user, now)),
  }),
  "requests.get": ({ db, user, me, params, now }) => {
    const r = findRequest(db, params.id);
    if (!me.isTeam && r.requesterId !== user.id) throw notFound("Demande");
    return toRequest(db, r, user, now);
  },
  "requests.create": ({ db, user, body, now }) => {
    const r: MockRequest = {
      id: newId(),
      type: body.details.type,
      details: body.details,
      message: body.message,
      preferredAt: body.preferredAt,
      status: "pending",
      reply: null,
      requesterId: user.id,
      handledById: null,
      linked: null,
      yahrzeitHebrew: null,
      createdAt: now,
      updatedAt: now,
    };
    db.requests.unshift(r);
    return toRequest(db, r, user, now);
  },
  "requests.accept": ({ db, user, params, body, now }) => {
    const r = findRequest(db, params.id);
    if (r.status !== "pending") throw new MockError("conflict", "Demande déjà traitée");
    let linked: RavRequest["linked"] = null;
    if (body.as === "call") linked = { kind: "call", id: createCall(db, user, body.call, now, r.id).id };
    if (body.as === "event") linked = { kind: "event", id: createEvent(db, user, body.event, now, r.id).id };
    Object.assign(r, {
      status: "accepted",
      reply: body.reply ?? null,
      handledById: user.id,
      linked,
      updatedAt: now,
    });
    audit(db, user, "requests.accept", r.id, now);
    return { request: toRequest(db, r, user, now), linked };
  },
  "requests.decline": ({ db, user, params, body, now }) => {
    const r = findRequest(db, params.id);
    if (r.status !== "pending") throw new MockError("conflict", "Demande déjà traitée");
    Object.assign(r, { status: "declined", reply: body.reply, handledById: user.id, updatedAt: now });
    audit(db, user, "requests.decline", r.id, now);
    return toRequest(db, r, user, now);
  },

  "events.list": ({ db, user, query, now }) => {
    const from = now - (query.pastDays ?? 0) * DAY - 6 * 60 * 60 * 1000;
    return {
      events: db.events
        .filter((e) => (e.endsAt ?? e.startsAt) >= from)
        .sort((a, b) => a.startsAt - b.startsAt)
        .map((e) => toEvent(db, e, user, now)),
    };
  },
  "events.get": ({ db, user, params, now }) => toEvent(db, findEvent(db, params.id), user, now),
  "events.ics": ({ db, params }) => {
    const e = findEvent(db, params.id);
    const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Chabad St Barth//mock//FR",
      "BEGIN:VEVENT",
      `UID:${e.id}`,
      `DTSTAMP:${stamp(e.updatedAt)}`,
      `DTSTART:${stamp(e.startsAt)}`,
      `SUMMARY:${e.title.fr || e.title.en}`,
      `LOCATION:${e.place}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8" } });
  },
  "events.create": ({ db, user, body, now }) =>
    toEvent(db, createEvent(db, user, body, now, null), user, now),
  "events.update": ({ db, user, params, body, now }) => {
    const e = findEvent(db, params.id);
    for (const [k, v] of Object.entries(body)) {
      if (v !== undefined) (e as unknown as Record<string, unknown>)[k] = v;
    }
    e.updatedAt = now;
    audit(db, user, "events.update", e.id, now);
    return toEvent(db, e, user, now);
  },
  "events.delete": ({ db, user, params, now }) => {
    findEvent(db, params.id);
    db.events = db.events.filter((e) => e.id !== params.id);
    audit(db, user, "events.delete", params.id, now);
    return ok;
  },
  "events.respond": ({ db, user, params, body, now }) => {
    const e = findEvent(db, params.id);
    e.responses = e.responses.filter((r) => r.userId !== user.id);
    e.responses.push({ userId: user.id, answer: body.answer });
    return toEvent(db, e, user, now);
  },
  "events.dedication.propose": ({ db, user, params, body, now }) => {
    const e = findEvent(db, params.id);
    if (e.dedication?.status === "approved") throw new MockError("conflict", "Kiddouch déjà dédié");
    e.dedication = { text: body.text, status: "pending", byId: user.id };
    return toEvent(db, e, user, now);
  },
  "events.dedication.review": ({ db, user, params, body, now }) => {
    const e = findEvent(db, params.id);
    if (!e.dedication) throw notFound("Dédicace");
    if (body.approve) e.dedication.status = "approved";
    else e.dedication = null;
    audit(db, user, "events.dedication.review", e.id, now);
    return toEvent(db, e, user, now);
  },

  "announcements.list": ({ db }) => ({
    announcements: db.announcements
      .slice(0, 20)
      .map(({ authorId, ...a }) => ({ ...a, author: ref(db, authorId) })),
  }),
  "announcements.create": ({ db, user, body, now }) => {
    const a = { id: newId(), body: body.body, audience: body.audience, authorId: user.id, createdAt: now };
    db.announcements.unshift(a);
    audit(db, user, "announcements.create", a.id, now);
    const { authorId, ...rest } = a;
    return { ...rest, author: ref(db, authorId) };
  },
  "pages.list": ({ db, query }) => ({
    pages: db.pages
      .filter((p) => !query.kind || p.kind === query.kind)
      .sort((a, b) => a.position - b.position)
      .map((p) => toPage(db, p)),
  }),
  "pages.get": ({ db, params }) => {
    const p = db.pages.find((x) => x.slug === params.slug);
    if (!p) throw notFound("Page");
    return toPage(db, p);
  },
  "pages.upsert": ({ db, user, params, body, now }) => {
    let p = db.pages.find((x) => x.slug === params.slug);
    if (!p) {
      p = { ...body, slug: params.slug, updatedAt: now, updatedById: user.id };
      db.pages.push(p);
    } else Object.assign(p, body, { updatedAt: now, updatedById: user.id });
    audit(db, user, "pages.upsert", p.slug, now);
    return toPage(db, p);
  },
  "uploads.create": ({ db, request }) => {
    const type = request.headers.get("content-type") ?? "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) {
      throw new MockError("bad_request", "Format d'image non accepté");
    }
    const key = `${newId()}.${type.split("/")[1]}`;
    db.media.set(key, type);
    return { key, url: `${API_BASE}/media/${key}` };
  },
  "media.get": ({ params }) => {
    // Image de remplacement : un dégradé lagon.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><rect width="400" height="240" fill="#0f6e78"/><text x="200" y="130" font-size="20" text-anchor="middle" fill="#fff">${params.key.slice(0, 8)}</text></svg>`;
    return new Response(svg, { headers: { "content-type": "image/svg+xml" } });
  },

  "devices.register": ({ db, user, body }) => {
    db.devices = db.devices.filter((d) => d.token !== body.token);
    db.devices.push({ token: body.token, userId: user.id, platform: body.platform });
    return ok;
  },
  "devices.unregister": ({ db, params }) => {
    db.devices = db.devices.filter((d) => d.token !== params.token);
    return ok;
  },

  "team.users": ({ db, now }) => ({
    users: db.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isTeam: userIsTeam(db, u, now),
      createdAt: u.createdAt,
    })),
  }),
  "team.role": ({ db, user, params, body, now }) => {
    const u = db.users.find((x) => x.id === params.id);
    if (!u) throw notFound("Membre");
    if (u.id === user.id) throw new MockError("bad_request", "Impossible de changer son propre rôle");
    u.role = body.role;
    audit(db, user, "team.role", u.id, now);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isTeam: userIsTeam(db, u, now),
      createdAt: u.createdAt,
    };
  },
  "relays.list": ({ db, now }) => ({
    relays: db.relays
      .sort((a, b) => b.startsAt - a.startsAt)
      .map((r) => ({
        id: r.id,
        user: ref(db, r.userId),
        startsAt: r.startsAt,
        endsAt: r.endsAt,
        active: r.startsAt <= now && now < r.endsAt,
        createdBy: ref(db, r.createdById),
        createdAt: r.createdAt,
      })),
  }),
  "relays.create": ({ db, user, body, now }) => {
    if (!db.users.some((u) => u.id === body.userId)) throw notFound("Membre");
    const r = { id: newId(), ...body, createdById: user.id, createdAt: now };
    db.relays.push(r);
    audit(db, user, "relays.create", r.id, now);
    return {
      id: r.id,
      user: ref(db, r.userId),
      startsAt: r.startsAt,
      endsAt: r.endsAt,
      active: r.startsAt <= now && now < r.endsAt,
      createdBy: ref(db, user.id),
      createdAt: now,
    };
  },
  "relays.delete": ({ db, user, params, now }) => {
    if (!db.relays.some((r) => r.id === params.id)) throw notFound("Relais");
    db.relays = db.relays.filter((r) => r.id !== params.id);
    audit(db, user, "relays.delete", params.id, now);
    return ok;
  },
  "directory.list": ({ db, query, now }) => {
    const q = query.q?.toLowerCase() ?? "";
    return {
      entries: db.users
        .filter((u) => u.directoryConsent)
        .filter((u) => !q || u.name.toLowerCase().includes(q))
        .filter((u) => !query.onIsland || String(onIsland(u, now)) === query.onIsland)
        .map((u) => ({
          user: ref(db, u.id),
          phone: u.phone,
          neighborhood: u.neighborhood,
          resident: u.resident,
          onIsland: onIsland(u, now),
          attendance90d: db.calls.filter((c) =>
            c.responses.some((r) => r.userId === u.id && r.answer === "yes"),
          ).length,
          lastYesAt: null,
          yahrzeits: [],
          noteCount: db.notes.filter((n) => n.userId === u.id).length,
        })),
    };
  },
  "directory.notes.list": ({ db, params }) => ({
    notes: db.notes
      .filter((n) => n.userId === params.id)
      .map(({ authorId, ...n }) => ({ ...n, author: ref(db, authorId) })),
  }),
  "directory.notes.create": ({ db, user, params, body, now }) => {
    if (!db.users.some((u) => u.id === params.id)) throw notFound("Membre");
    const n = {
      id: newId(),
      userId: params.id,
      body: body.body,
      authorId: user.id,
      createdAt: now,
      updatedAt: now,
    };
    db.notes.push(n);
    const { authorId, ...rest } = n;
    return { ...rest, author: ref(db, authorId) };
  },
  "directory.notes.update": ({ db, params, body, now }) => {
    const n = db.notes.find((x) => x.id === params.noteId && x.userId === params.id);
    if (!n) throw notFound("Note");
    n.body = body.body;
    n.updatedAt = now;
    const { authorId, ...rest } = n;
    return { ...rest, author: ref(db, authorId) };
  },
  "directory.notes.delete": ({ db, params }) => {
    if (!db.notes.some((x) => x.id === params.noteId)) throw notFound("Note");
    db.notes = db.notes.filter((x) => x.id !== params.noteId);
    return ok;
  },
  "audit.list": ({ db }) => ({
    entries: db.audit.map(({ actorId, ...a }) => ({ ...a, actor: ref(db, actorId) })),
  }),
};

function hash12(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(12, "0").slice(-12);
}

// ── Enveloppe commune : accès, validation, erreurs ────────────

function errorResponse(code: ErrorCode, message: string, details?: unknown) {
  return HttpResponse.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status: STATUS[code] },
  );
}

type Schema = Exclude<RouteDef["body"], "binary">;

function parse(schema: Schema, value: unknown) {
  if (!schema) return { success: true as const, data: undefined };
  return schema.safeParse(value);
}

export interface MockHandlerOptions {
  /** Latence simulée en ms (navigateur : 300 ms pour voir les états de chargement). */
  delayMs?: number;
}

function makeHandler<K extends RouteId>(id: K, opts: MockHandlerOptions): HttpHandler {
  const def = routes[id];
  const method = def.method.toLowerCase() as "get" | "post" | "put" | "patch" | "delete";
  return http[method](`${API_BASE}${def.path}`, async ({ request, params }) => {
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
    const db = mockDb();
    const now = Date.now();
    const auth = request.headers.get("authorization");
    const user = auth?.startsWith("Bearer ") ? userFromToken(db, auth.slice(7)) : null;
    const me = user ? toMe(db, user, now) : null;
    if (def.access !== "public" && !me) return errorResponse("unauthorized", "Session absente ou expirée");
    if (!hasAccess(def.access, me)) return errorResponse("forbidden", "Accès refusé");

    const p = parse("params" in def ? def.params : undefined, params);
    const url = new URL(request.url);
    const q = parse("query" in def ? def.query : undefined, Object.fromEntries(url.searchParams));
    let rawBody: unknown;
    const bodyDef = "body" in def ? def.body : undefined;
    if (bodyDef === "binary") rawBody = await request.arrayBuffer();
    else if (bodyDef) rawBody = await request.json().catch(() => undefined);
    const b = bodyDef === "binary" ? { success: true as const, data: rawBody } : parse(bodyDef, rawBody);
    for (const r of [p, q, b]) {
      if (!r.success) return errorResponse("bad_request", "Requête invalide", r.error.issues);
    }

    try {
      const resolver = resolvers[id] as Resolver<RouteId>;
      const out = await resolver({
        params: p.data,
        query: q.data,
        body: b.data,
        user: user as MockUser,
        me: me as Me,
        db,
        now,
        request,
      } as Ctx<RouteId>);
      if (def.response === "raw") return out as Response;
      // Le faux serveur respecte le contrat, comme l'API réelle.
      return HttpResponse.json(def.response.parse(out) as Record<string, unknown>);
    } catch (e) {
      if (e instanceof MockError) return errorResponse(e.code, e.message);
      throw e;
    }
  });
}

/** Un handler MSW par route du contrat. */
export function createHandlers(opts: MockHandlerOptions = {}): HttpHandler[] {
  return (Object.keys(routes) as RouteId[]).map((id) => makeHandler(id, opts));
}
