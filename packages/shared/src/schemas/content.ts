import { z } from "zod";
import { I18nText, I18nTextInput, Id, Timestamp, UserRef } from "./common";

// ── Annonces ────────────────────────────────────────────────

export const Audience = z.enum(["all", "on_island"]);
export type Audience = z.infer<typeof Audience>;

export const Announcement = z.object({
  id: Id,
  body: I18nText,
  audience: Audience,
  author: UserRef,
  createdAt: Timestamp,
});
export type Announcement = z.infer<typeof Announcement>;

export const AnnouncementList = z.object({ announcements: z.array(Announcement) });
export type AnnouncementList = z.infer<typeof AnnouncementList>;

export const CreateAnnouncement = z.object({
  body: I18nTextInput,
  audience: Audience.default("all"),
});
export type CreateAnnouncement = z.infer<typeof CreateAnnouncement>;

// ── Pages d'infos et textes de prière ───────────────────────

export const PageKind = z.enum(["info", "text"]);
export type PageKind = z.infer<typeof PageKind>;

export const ReviewStatus = z.enum(["to_review", "reviewed"]);
export type ReviewStatus = z.infer<typeof ReviewStatus>;

export const Slug = z
  .string()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9-]+$/, "Slug : lettres minuscules, chiffres et tirets");

export const Page = z.object({
  slug: Slug,
  kind: PageKind,
  position: z.int(),
  title: I18nText,
  /** Markdown simple (titres, listes, liens, gras). Pour un texte : la traduction. */
  body: I18nText,
  /** Texte hébreu, pour kind = "text". */
  hebrew: z.string().nullable(),
  /** Translittération latine, pour kind = "text". */
  phonetic: z.string().nullable(),
  reviewStatus: ReviewStatus,
  updatedAt: Timestamp,
  updatedBy: UserRef.nullable(),
});
export type Page = z.infer<typeof Page>;

export const PageList = z.object({ pages: z.array(Page) });
export type PageList = z.infer<typeof PageList>;

export const PageListQuery = z.object({ kind: PageKind.optional() });

export const SlugParams = z.object({ slug: Slug });

export const UpsertPage = z.object({
  kind: PageKind,
  position: z.int().default(0),
  title: I18nTextInput,
  body: I18nText,
  hebrew: z.string().nullable().default(null),
  phonetic: z.string().nullable().default(null),
  reviewStatus: ReviewStatus.default("to_review"),
});
export type UpsertPage = z.infer<typeof UpsertPage>;

// ── Photos ──────────────────────────────────────────────────

export const UploadResult = z.object({
  key: z.string(),
  url: z.string(),
});
export type UploadResult = z.infer<typeof UploadResult>;

export const MediaParams = z.object({ key: z.string().min(1).max(200) });

/** Formats acceptés et taille maximale des photos. */
export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
