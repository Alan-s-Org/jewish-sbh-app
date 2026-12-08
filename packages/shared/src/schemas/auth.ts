import { z } from "zod";
import { Lang, Role, Timestamp } from "./common";
import { Me } from "./me";

/** Jeton d'identité renvoyé par Sign in with Apple, plus le nom transmis à la première connexion seulement. */
export const AppleAuthInput = z.object({
  identityToken: z.string().min(20),
  givenName: z.string().trim().max(60).nullish(),
  familyName: z.string().trim().max(60).nullish(),
  lang: Lang.optional(),
});
export type AppleAuthInput = z.infer<typeof AppleAuthInput>;

/** Connexion de développement, active seulement si DEV_AUTH=1. */
export const DevAuthInput = z.object({
  name: z.string().trim().min(1).max(60),
  role: Role.optional(),
  lang: Lang.optional(),
});
export type DevAuthInput = z.infer<typeof DevAuthInput>;

export const AuthResult = z.object({
  /** Jeton opaque à envoyer dans `Authorization: Bearer <token>`. */
  token: z.string(),
  expiresAt: Timestamp,
  me: Me,
});
export type AuthResult = z.infer<typeof AuthResult>;
