/**
 * Schéma D1 (SQLite). Toute modification passe par `pnpm --filter @sbh/api db:generate`
 * qui écrit une nouvelle migration dans apps/api/migrations. Ne jamais éditer une migration publiée.
 *
 * Conventions : ids UUID v7 en texte, instants en millisecondes UTC (integer),
 * textes bilingues en deux colonnes `_fr` / `_en`, booléens en integer 0/1.
 */
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey();
const createdAt = () => integer("created_at").notNull();
const bool = (name: string) => integer(name, { mode: "boolean" }).notNull().default(false);

// ── Membres et sessions ─────────────────────────────────────

export const users = sqliteTable(
  "users",
  {
    id: id(),
    /** `sub` du jeton Apple ; null pour les comptes de développement. */
    appleSub: text("apple_sub"),
    email: text("email"),
    name: text("name").notNull().default(""),
    phone: text("phone"),
    lang: text("lang", { enum: ["fr", "en"] })
      .notNull()
      .default("fr"),
    role: text("role", { enum: ["member", "admin", "rav"] })
      .notNull()
      .default("member"),
    resident: bool("resident"),
    neighborhood: text("neighborhood"),
    directoryConsent: bool("directory_consent"),
    /** Fin de la présence « sur l'île » déduite de la dernière position. La position elle-même n'est jamais stockée. */
    onIslandUntil: integer("on_island_until"),
    arrivalAt: integer("arrival_at"),
    departureAt: integer("departure_at"),
    createdAt: createdAt(),
    updatedAt: integer("updated_at").notNull(),
    /** Suppression du compte : données personnelles effacées, ligne gardée pour l'historique. */
    deletedAt: integer("deleted_at"),
  },
  (t) => [uniqueIndex("users_apple_sub").on(t.appleSub), index("users_role").on(t.role)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 hexadécimal du jeton. Le jeton en clair n'est jamais stocké. */
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    expiresAt: integer("expires_at").notNull(),
    lastSeenAt: integer("last_seen_at").notNull(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

export const relays = sqliteTable(
  "relays",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startsAt: integer("starts_at").notNull(),
    endsAt: integer("ends_at").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("relays_user").on(t.userId), index("relays_period").on(t.startsAt, t.endsAt)],
);

export const devices = sqliteTable(
  "devices",
  {
    /** Jeton FCM. */
    token: text("token").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: text("platform", { enum: ["ios", "android", "web"] }).notNull(),
    createdAt: createdAt(),
    lastSeenAt: integer("last_seen_at").notNull(),
  },
  (t) => [index("devices_user").on(t.userId)],
);

// ── Appels (minyane) ────────────────────────────────────────

export const calls = sqliteTable(
  "calls",
  {
    id: id(),
    prayer: text("prayer", { enum: ["shacharit", "mincha", "maariv", "mincha_maariv", "other"] }).notNull(),
    prayerLabel: text("prayer_label"),
    startsAt: integer("starts_at").notNull(),
    place: text("place").notNull(),
    note: text("note").notNull().default(""),
    kaddish: bool("kaddish"),
    audience: text("audience", { enum: ["on_island", "all"] })
      .notNull()
      .default("on_island"),
    status: text("status", { enum: ["open", "confirmed", "cancelled"] })
      .notNull()
      .default("open"),
    cancelReason: text("cancel_reason"),
    confirmedAt: integer("confirmed_at"),
    /** Dernière relance envoyée (Lot C), pour ne pas relancer deux fois. */
    remindedAt: integer("reminded_at"),
    requestId: text("request_id"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("calls_starts").on(t.startsAt), index("calls_status").on(t.status)],
);

export const callResponses = sqliteTable(
  "call_responses",
  {
    callId: text("call_id")
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    answer: text("answer", { enum: ["yes", "no"] }).notNull(),
    respondedAt: integer("responded_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.callId, t.userId] }), index("call_responses_user").on(t.userId)],
);

// ── Événements ──────────────────────────────────────────────

export const events = sqliteTable(
  "events",
  {
    id: id(),
    titleFr: text("title_fr").notNull().default(""),
    titleEn: text("title_en").notNull().default(""),
    bodyFr: text("body_fr").notNull().default(""),
    bodyEn: text("body_en").notNull().default(""),
    startsAt: integer("starts_at").notNull(),
    endsAt: integer("ends_at"),
    place: text("place").notNull().default(""),
    imageKey: text("image_key"),
    /** Dédicace de Kiddouch (une par événement). */
    dedicationText: text("dedication_text"),
    dedicationStatus: text("dedication_status", { enum: ["pending", "approved"] }),
    dedicationBy: text("dedication_by").references(() => users.id, { onDelete: "set null" }),
    requestId: text("request_id"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: integer("updated_at").notNull(),
    deletedAt: integer("deleted_at"),
  },
  (t) => [index("events_starts").on(t.startsAt)],
);

export const eventResponses = sqliteTable(
  "event_responses",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    answer: text("answer", { enum: ["yes", "maybe", "no"] }).notNull(),
    respondedAt: integer("responded_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] })],
);

// ── Demandes au Rav ─────────────────────────────────────────

export const requests = sqliteTable(
  "requests",
  {
    id: id(),
    type: text("type", { enum: ["kaddish", "minyan", "refuah", "kashering", "study", "other"] }).notNull(),
    /** JSON validé par RequestDetails. */
    details: text("details", { mode: "json" }).notNull(),
    message: text("message").notNull().default(""),
    preferredAt: integer("preferred_at"),
    status: text("status", { enum: ["pending", "accepted", "declined"] })
      .notNull()
      .default("pending"),
    reply: text("reply"),
    requesterId: text("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    handledBy: text("handled_by").references(() => users.id, { onDelete: "set null" }),
    linkedKind: text("linked_kind", { enum: ["call", "event"] }),
    linkedId: text("linked_id"),
    /** Pour un Kaddish de yahrzeit : date hébraïque calculée (Lot E), ex. "12 Kislev". */
    yahrzeitHebrew: text("yahrzeit_hebrew"),
    createdAt: createdAt(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("requests_status").on(t.status), index("requests_requester").on(t.requesterId)],
);

// ── Contenu ─────────────────────────────────────────────────

export const announcements = sqliteTable(
  "announcements",
  {
    id: id(),
    bodyFr: text("body_fr").notNull().default(""),
    bodyEn: text("body_en").notNull().default(""),
    audience: text("audience", { enum: ["all", "on_island"] })
      .notNull()
      .default("all"),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("announcements_created").on(t.createdAt)],
);

export const pages = sqliteTable("pages", {
  slug: text("slug").primaryKey(),
  kind: text("kind", { enum: ["info", "text"] }).notNull(),
  position: integer("position").notNull().default(0),
  titleFr: text("title_fr").notNull().default(""),
  titleEn: text("title_en").notNull().default(""),
  bodyFr: text("body_fr").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  hebrew: text("hebrew"),
  phonetic: text("phonetic"),
  reviewStatus: text("review_status", { enum: ["to_review", "reviewed"] })
    .notNull()
    .default("to_review"),
  updatedAt: integer("updated_at").notNull(),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
});

// ── Équipe ──────────────────────────────────────────────────

export const memberNotes = sqliteTable(
  "member_notes",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("member_notes_user").on(t.userId)],
);

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: id(),
    actorId: text("actor_id")
      .notNull()
      .references(() => users.id),
    /** Ex. "call.create", "role.update", "relay.create". */
    action: text("action").notNull(),
    target: text("target"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created").on(t.createdAt)],
);

/** Envois déjà faits, pour qu'un cron rejoué n'envoie pas deux fois (Lot C). */
export const notificationLog = sqliteTable("notification_log", {
  /** Clé d'unicité, ex. "friday:2026-12-11" ou "call-confirmed:<id>". */
  key: text("key").primaryKey(),
  sentAt: integer("sent_at").notNull(),
});
