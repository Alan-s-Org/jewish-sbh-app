import { type Announcement, type Page, UPLOAD_MAX_BYTES, UPLOAD_TYPES } from "@sbh/shared";
import { asc, desc, eq } from "drizzle-orm";
import { announcements, pages } from "../../db/schema";
import { ApiError, badRequest, notFound } from "../../lib/errors";
import { uuidv7 } from "../../lib/ids";
import type { Handlers } from "../types";
import { audienceIds, loadNames, mediaUrl, ref } from "./common";

type PageRow = typeof pages.$inferSelect;

function toPage(r: PageRow, names: Map<string, string>): Page {
  return {
    slug: r.slug,
    kind: r.kind,
    position: r.position,
    title: { fr: r.titleFr, en: r.titleEn },
    body: { fr: r.bodyFr, en: r.bodyEn },
    hebrew: r.hebrew,
    phonetic: r.phonetic,
    reviewStatus: r.reviewStatus,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy ? ref(names, r.updatedBy) : null,
  };
}

const EXT: Record<(typeof UPLOAD_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Vérifie la signature du fichier : le Content-Type seul ne suffit pas. */
export function sniffImage(b: Uint8Array): (typeof UPLOAD_TYPES)[number] | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Clés produites par POST /uploads : uuid + extension. Tout le reste est refusé sans lire R2. */
const KEY_RE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

export const contentHandlers: Handlers = {
  "announcements.list": async ({ db }) => {
    const rows = await db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(20);
    const names = await loadNames(
      db,
      rows.map((r) => r.authorId),
    );
    const list: Announcement[] = rows.map((r) => ({
      id: r.id,
      body: { fr: r.bodyFr, en: r.bodyEn },
      audience: r.audience,
      author: ref(names, r.authorId),
      createdAt: r.createdAt,
    }));
    return { announcements: list };
  },

  "announcements.create": async ({ body, user, db, now, notify, audit }) => {
    const row = await db
      .insert(announcements)
      .values({
        id: uuidv7(now),
        bodyFr: body.body.fr,
        bodyEn: body.body.en,
        audience: body.audience,
        authorId: user.id,
        createdAt: now,
      })
      .returning()
      .get();
    await audit("announcement.create", row.id);
    const ids = (await audienceIds(db, body.audience, now)).filter((id) => id !== user.id);
    await notify.send(
      ids,
      {
        title: { fr: "Annonce", en: "Announcement" },
        body: body.body,
        data: { kind: "announcement", id: row.id },
      },
      { dedupeKey: `announcement:${row.id}` },
    );
    return {
      id: row.id,
      body: { fr: row.bodyFr, en: row.bodyEn },
      audience: row.audience,
      author: { id: user.id, name: user.row.name },
      createdAt: row.createdAt,
    };
  },

  "pages.list": async ({ query, db }) => {
    const base = db.select().from(pages);
    const rows = await (query.kind ? base.where(eq(pages.kind, query.kind)) : base).orderBy(
      asc(pages.kind),
      asc(pages.position),
      asc(pages.slug),
    );
    const names = await loadNames(
      db,
      rows.map((r) => r.updatedBy),
    );
    return { pages: rows.map((r) => toPage(r, names)) };
  },

  "pages.get": async ({ params, db }) => {
    const row = await db.select().from(pages).where(eq(pages.slug, params.slug)).get();
    if (!row) throw notFound("Page");
    return toPage(row, await loadNames(db, [row.updatedBy]));
  },

  "pages.upsert": async ({ params, body, user, db, now, audit }) => {
    const values = {
      kind: body.kind,
      position: body.position,
      titleFr: body.title.fr,
      titleEn: body.title.en,
      bodyFr: body.body.fr,
      bodyEn: body.body.en,
      hebrew: body.hebrew,
      phonetic: body.phonetic,
      reviewStatus: body.reviewStatus,
      updatedAt: now,
      updatedBy: user.id,
    };
    const row = await db
      .insert(pages)
      .values({ slug: params.slug, ...values })
      .onConflictDoUpdate({ target: pages.slug, set: values })
      .returning()
      .get();
    await audit("page.upsert", params.slug);
    return toPage(row, new Map([[user.id, user.row.name]]));
  },

  "uploads.create": async ({ body, env, now, c, audit }) => {
    const declared = (c.req.header("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
    if (!(UPLOAD_TYPES as readonly string[]).includes(declared))
      throw badRequest("Formats acceptés : JPEG, PNG, WebP");
    const bytes = new Uint8Array(body);
    if (bytes.byteLength === 0) throw badRequest("Fichier vide");
    if (bytes.byteLength > UPLOAD_MAX_BYTES)
      throw new ApiError("too_large", "Photo trop lourde (5 Mo maximum)");
    const type = sniffImage(bytes);
    if (type !== declared) throw badRequest("Le contenu ne correspond pas au type annoncé");
    const key = `${uuidv7(now)}.${EXT[type]}`;
    await env.MEDIA.put(key, bytes, {
      httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" },
    });
    await audit("upload.create", key);
    return { key, url: mediaUrl(env, key) as string };
  },

  "media.get": async ({ params, env, c }) => {
    if (!KEY_RE.test(params.key)) throw notFound("Photo");
    const headersOf = (o: R2Object) =>
      new Headers({
        "content-type": o.httpMetadata?.contentType ?? "application/octet-stream",
        "cache-control": "public, max-age=31536000, immutable",
        etag: o.httpEtag,
        "x-content-type-options": "nosniff",
      });
    const inm = c.req.header("if-none-match");
    if (inm) {
      const head = await env.MEDIA.head(params.key);
      if (!head) throw notFound("Photo");
      if (inm === head.httpEtag) return new Response(null, { status: 304, headers: headersOf(head) });
    }
    const obj = await env.MEDIA.get(params.key);
    if (!obj) throw notFound("Photo");
    const headers = headersOf(obj);
    return new Response(obj.body, { headers });
  },
};
