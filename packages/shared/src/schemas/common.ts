import { z } from "zod";

/** Identifiant UUID (v7, généré par le Worker). */
export const Id = z.uuid();
export type Id = z.infer<typeof Id>;

/** Instant en millisecondes UTC. Affiché dans le fuseau America/St_Barthelemy. */
export const Timestamp = z.int().nonnegative();
export type Timestamp = z.infer<typeof Timestamp>;

export const Lang = z.enum(["fr", "en"]);
export type Lang = z.infer<typeof Lang>;

/** Rôle stocké. Les relais sont des membres avec une ligne active dans `relays`. */
export const Role = z.enum(["member", "admin", "rav"]);
export type Role = z.infer<typeof Role>;

/** Niveau d'accès d'une route. `team` = Rav, admins, et relais pendant leurs dates. */
export const Access = z.enum(["public", "member", "team", "rav"]);
export type Access = z.infer<typeof Access>;

/** Texte en deux langues. */
export const I18nText = z.object({
  fr: z.string(),
  en: z.string(),
});
export type I18nText = z.infer<typeof I18nText>;

/** Texte bilingue saisi par l'équipe : au moins une langue remplie. */
export const I18nTextInput = I18nText.refine((t) => t.fr.trim() !== "" || t.en.trim() !== "", {
  message: "Au moins une langue doit être remplie",
});

/** Référence courte vers un membre, affichée aux autres membres. */
export const UserRef = z.object({
  id: Id,
  name: z.string(),
});
export type UserRef = z.infer<typeof UserRef>;

export const Phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ().-]{6,20}$/, "Numéro de téléphone invalide");

export const ErrorCode = z.enum([
  "bad_request",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "too_large",
  "not_implemented",
  "internal",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

/** Corps de toutes les erreurs d'API. */
export const ErrorBody = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ErrorBody = z.infer<typeof ErrorBody>;

export const Ok = z.object({ ok: z.literal(true) });
export type Ok = z.infer<typeof Ok>;

export const IdParams = z.object({ id: Id });
