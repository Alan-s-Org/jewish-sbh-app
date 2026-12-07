import { z } from "zod";
import { Id, Lang, Phone, Role, Timestamp } from "./common";

/** Le membre connecté, tel qu'il se voit lui-même. */
export const Me = z.object({
  id: Id,
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  lang: Lang,
  role: Role,
  /** Vrai si le membre fait partie de l'équipe en ce moment (Rav, admin, ou relais dans ses dates). */
  isTeam: z.boolean(),
  /** Fin du relais en cours, si le membre est relais. */
  relayUntil: Timestamp.nullable(),
  resident: z.boolean(),
  neighborhood: z.string().nullable(),
  directoryConsent: z.boolean(),
  onIsland: z.boolean(),
  onIslandUntil: Timestamp.nullable(),
  arrivalAt: Timestamp.nullable(),
  departureAt: Timestamp.nullable(),
  /** Vrai tant que le prénom n'a pas été saisi (écran de première ouverture). */
  needsOnboarding: z.boolean(),
  createdAt: Timestamp,
});
export type Me = z.infer<typeof Me>;

export const UpdateMe = z
  .object({
    name: z.string().trim().min(1).max(60),
    phone: Phone.nullable(),
    lang: Lang,
    resident: z.boolean(),
    neighborhood: z.string().trim().max(60).nullable(),
    directoryConsent: z.boolean(),
    arrivalAt: Timestamp.nullable(),
    departureAt: Timestamp.nullable(),
  })
  .partial()
  .refine((v) => v.arrivalAt == null || v.departureAt == null || v.arrivalAt <= v.departureAt, {
    message: "La date de départ doit suivre la date d'arrivée",
    path: ["departureAt"],
  });
export type UpdateMe = z.infer<typeof UpdateMe>;

/** Position envoyée à l'ouverture de l'app. Jamais stockée ni journalisée. */
export const LocationInput = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative().optional(),
});
export type LocationInput = z.infer<typeof LocationInput>;

export const LocationResult = z.object({
  onIsland: z.boolean(),
  onIslandUntil: Timestamp.nullable(),
});
export type LocationResult = z.infer<typeof LocationResult>;

export const Platform = z.enum(["ios", "android", "web"]);
export type Platform = z.infer<typeof Platform>;

export const RegisterDevice = z.object({
  token: z.string().min(10).max(4096),
  platform: Platform,
});
export type RegisterDevice = z.infer<typeof RegisterDevice>;

export const DeviceParams = z.object({ token: z.string().min(10).max(4096) });

export const Arrival = z.object({
  user: z.object({ id: Id, name: z.string(), phone: z.string().nullable() }),
  arrivalAt: Timestamp,
  departureAt: Timestamp.nullable(),
});
export type Arrival = z.infer<typeof Arrival>;

export const ArrivalList = z.object({ arrivals: z.array(Arrival) });
export type ArrivalList = z.infer<typeof ArrivalList>;
