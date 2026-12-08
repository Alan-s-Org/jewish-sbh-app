import { z } from "zod";
import { I18nText, I18nTextInput, Id, Timestamp, UserRef } from "./common";

export const EventAnswer = z.enum(["yes", "maybe", "no"]);
export type EventAnswer = z.infer<typeof EventAnswer>;

export const DedicationStatus = z.enum(["pending", "approved"]);
export type DedicationStatus = z.infer<typeof DedicationStatus>;

/** Dédicace de Kiddouch : « en mémoire de… », « en l'honneur de… ». */
export const Dedication = z.object({
  text: z.string(),
  status: DedicationStatus,
  /** Visible par l'équipe et par l'auteur seulement ; null pour les autres membres. */
  by: UserRef.nullable(),
});
export type Dedication = z.infer<typeof Dedication>;

export const Event = z.object({
  id: Id,
  title: I18nText,
  body: I18nText,
  startsAt: Timestamp,
  endsAt: Timestamp.nullable(),
  place: z.string(),
  /** URL absolue de la photo (servie par GET /media/:key), ou null. */
  imageUrl: z.string().nullable(),
  imageKey: z.string().nullable(),
  counts: z.object({
    yes: z.int().nonnegative(),
    maybe: z.int().nonnegative(),
    no: z.int().nonnegative(),
  }),
  myAnswer: EventAnswer.nullable(),
  /** Seule une dédicace approuvée est montrée aux membres ; l'équipe voit aussi celles en attente. */
  dedication: Dedication.nullable(),
  requestId: Id.nullable(),
  createdBy: UserRef,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Event = z.infer<typeof Event>;

export const EventList = z.object({ events: z.array(Event) });
export type EventList = z.infer<typeof EventList>;

export const EventListQuery = z.object({
  /** Inclure les événements passés des N derniers jours (équipe). */
  pastDays: z.coerce.number().int().min(0).max(365).optional(),
});

/** Champs d'un événement, sans valeurs par défaut (sinon un PATCH partiel écraserait les champs absents). */
const eventFields = {
  title: I18nTextInput,
  body: I18nText,
  startsAt: Timestamp,
  endsAt: Timestamp.nullable(),
  place: z.string().trim().max(120),
  imageKey: z.string().max(200).nullable(),
};

export const CreateEvent = z
  .object({
    ...eventFields,
    body: eventFields.body.default({ fr: "", en: "" }),
    endsAt: eventFields.endsAt.default(null),
    place: eventFields.place.default(""),
    imageKey: eventFields.imageKey.default(null),
    /** Envoyer la notification « nouvel événement » à tous les membres. */
    notify: z.boolean().default(true),
  })
  .refine((v) => v.endsAt == null || v.endsAt >= v.startsAt, {
    message: "La fin doit suivre le début",
    path: ["endsAt"],
  });
export type CreateEvent = z.infer<typeof CreateEvent>;

/** PATCH : seules les clés envoyées sont présentes après validation. */
export const UpdateEvent = z.object(eventFields).partial();
export type UpdateEvent = z.infer<typeof UpdateEvent>;

export const RespondEvent = z.object({ answer: EventAnswer });
export type RespondEvent = z.infer<typeof RespondEvent>;

export const ProposeDedication = z.object({ text: z.string().trim().min(3).max(200) });
export type ProposeDedication = z.infer<typeof ProposeDedication>;

export const ReviewDedication = z.object({ approve: z.boolean() });
export type ReviewDedication = z.infer<typeof ReviewDedication>;

export const EventIcsParams = z.object({ id: Id });
