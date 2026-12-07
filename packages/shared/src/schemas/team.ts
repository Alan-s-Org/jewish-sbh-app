import { z } from "zod";
import { Id, Role, Timestamp, UserRef } from "./common";

export const UpdateRole = z.object({ role: Role });
export type UpdateRole = z.infer<typeof UpdateRole>;

export const Relay = z.object({
  id: Id,
  user: UserRef,
  startsAt: Timestamp,
  endsAt: Timestamp,
  /** Vrai si les dates couvrent l'instant présent. */
  active: z.boolean(),
  createdBy: UserRef,
  createdAt: Timestamp,
});
export type Relay = z.infer<typeof Relay>;

export const RelayList = z.object({ relays: z.array(Relay) });
export type RelayList = z.infer<typeof RelayList>;

export const CreateRelay = z
  .object({
    userId: Id,
    startsAt: Timestamp,
    endsAt: Timestamp,
  })
  .refine((v) => v.endsAt > v.startsAt, { message: "La fin doit suivre le début", path: ["endsAt"] });
export type CreateRelay = z.infer<typeof CreateRelay>;

/** Membre tel que le Rav le voit dans la liste complète (gestion des rôles). */
export const TeamUser = z.object({
  id: Id,
  name: z.string(),
  email: z.string().nullable(),
  role: Role,
  isTeam: z.boolean(),
  createdAt: Timestamp,
});
export type TeamUser = z.infer<typeof TeamUser>;

export const TeamUserList = z.object({ users: z.array(TeamUser) });
export type TeamUserList = z.infer<typeof TeamUserList>;

export const YahrzeitInfo = z.object({
  deceasedName: z.string(),
  /** Date hébraïque, ex. "12 Kislev". */
  hebrewDate: z.string(),
  nextAt: Timestamp.nullable(),
});
export type YahrzeitInfo = z.infer<typeof YahrzeitInfo>;

/** Fiche de l'annuaire des locaux : membres qui ont donné leur accord. Visible par l'équipe. */
export const DirectoryEntry = z.object({
  user: UserRef,
  phone: z.string().nullable(),
  neighborhood: z.string().nullable(),
  resident: z.boolean(),
  onIsland: z.boolean(),
  attendance90d: z.int().nonnegative(),
  lastYesAt: Timestamp.nullable(),
  yahrzeits: z.array(YahrzeitInfo),
  noteCount: z.int().nonnegative(),
});
export type DirectoryEntry = z.infer<typeof DirectoryEntry>;

export const DirectoryList = z.object({ entries: z.array(DirectoryEntry) });
export type DirectoryList = z.infer<typeof DirectoryList>;

export const DirectoryQuery = z.object({
  q: z.string().trim().max(60).optional(),
  onIsland: z.enum(["true", "false"]).optional(),
});

export const MemberNote = z.object({
  id: Id,
  userId: Id,
  body: z.string(),
  author: UserRef,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type MemberNote = z.infer<typeof MemberNote>;

export const MemberNoteList = z.object({ notes: z.array(MemberNote) });
export type MemberNoteList = z.infer<typeof MemberNoteList>;

export const NoteInput = z.object({ body: z.string().trim().min(1).max(2000) });
export type NoteInput = z.infer<typeof NoteInput>;

export const NoteParams = z.object({ id: Id, noteId: Id });

export const AuditEntry = z.object({
  id: Id,
  actor: UserRef,
  action: z.string(),
  target: z.string().nullable(),
  createdAt: Timestamp,
});
export type AuditEntry = z.infer<typeof AuditEntry>;

export const AuditList = z.object({ entries: z.array(AuditEntry) });
export type AuditList = z.infer<typeof AuditList>;
