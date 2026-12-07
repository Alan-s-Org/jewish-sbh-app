import { z } from "zod";
import { Id, Phone, Timestamp, UserRef } from "./common";

export const Prayer = z.enum(["shacharit", "mincha", "maariv", "mincha_maariv", "other"]);
export type Prayer = z.infer<typeof Prayer>;

export const CallStatus = z.enum(["open", "confirmed", "cancelled"]);
export type CallStatus = z.infer<typeof CallStatus>;

export const CallAnswer = z.enum(["yes", "no"]);
export type CallAnswer = z.infer<typeof CallAnswer>;

/** Nombre de « je viens » qui confirme un minyane. */
export const MINYAN_SIZE = 10;

export const Call = z.object({
  id: Id,
  prayer: Prayer,
  /** Libellé libre quand prayer = "other". */
  prayerLabel: z.string().nullable(),
  startsAt: Timestamp,
  place: z.string(),
  note: z.string(),
  /** Appel lié à un Kaddish : l'app propose le texte du Kaddish. */
  kaddish: z.boolean(),
  status: CallStatus,
  createdBy: UserRef,
  /** Demande au Rav d'où vient l'appel, s'il y en a une. */
  requestId: Id.nullable(),
  yesCount: z.int().nonnegative(),
  noCount: z.int().nonnegative(),
  /** Prénoms de ceux qui viennent, dans l'ordre des réponses. */
  attendees: z.array(UserRef),
  myAnswer: CallAnswer.nullable(),
  confirmedAt: Timestamp.nullable(),
  createdAt: Timestamp,
});
export type Call = z.infer<typeof Call>;

export const CallList = z.object({ calls: z.array(Call) });
export type CallList = z.infer<typeof CallList>;

export const CreateCall = z
  .object({
    prayer: Prayer,
    prayerLabel: z.string().trim().max(60).nullish(),
    startsAt: Timestamp,
    place: z.string().trim().min(1).max(120),
    note: z.string().trim().max(500).default(""),
    kaddish: z.boolean().default(false),
    /** "on_island" (défaut) : membres sur l'île et résidents. "all" : tous les membres. */
    audience: z.enum(["on_island", "all"]).default("on_island"),
  })
  .refine((v) => v.prayer !== "other" || (v.prayerLabel ?? "").length > 0, {
    message: "Préciser la prière",
    path: ["prayerLabel"],
  });
export type CreateCall = z.infer<typeof CreateCall>;

export const RespondCall = z.object({ answer: CallAnswer });
export type RespondCall = z.infer<typeof RespondCall>;

export const CancelCall = z.object({ reason: z.string().trim().max(300).optional() });
export type CancelCall = z.infer<typeof CancelCall>;

/** « Qui appeler ? » : habitués sur l'île qui n'ont pas répondu à l'appel. */
export const CallSuggestion = z.object({
  user: UserRef,
  phone: Phone.nullable(),
  /** Nombre de « je viens » sur les 90 derniers jours. */
  yesCount90d: z.int().nonnegative(),
  lastYesAt: Timestamp.nullable(),
});
export type CallSuggestion = z.infer<typeof CallSuggestion>;

export const CallSuggestionList = z.object({ suggestions: z.array(CallSuggestion) });
export type CallSuggestionList = z.infer<typeof CallSuggestionList>;
