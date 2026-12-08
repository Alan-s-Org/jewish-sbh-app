import { z } from "zod";
import { CreateCall, Prayer } from "./calls";
import { Id, Timestamp, UserRef } from "./common";
import { CreateEvent } from "./events";

export const RequestType = z.enum(["kaddish", "minyan", "refuah", "kashering", "study", "other"]);
export type RequestType = z.infer<typeof RequestType>;

export const RequestStatus = z.enum(["pending", "accepted", "declined"]);
export type RequestStatus = z.infer<typeof RequestStatus>;

const name = z.string().trim().min(1).max(80);

/** Champs propres à chaque type de demande. */
export const RequestDetails = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("kaddish"),
    deceasedName: name,
    /** Nom du père ou de la mère du défunt, selon l'usage. */
    parentName: name.nullish(),
    relation: z.string().trim().max(60).nullish(),
    /** Date civile du décès (minuit UTC du jour). */
    dateOfDeath: Timestamp.nullish(),
    occasion: z.enum(["once", "yahrzeit", "shloshim", "other"]),
    prayer: Prayer.nullish(),
  }),
  z.object({
    type: z.literal("minyan"),
    prayer: Prayer,
    place: z.string().trim().min(1).max(120),
  }),
  z.object({
    type: z.literal("refuah"),
    /** Nom de la personne malade et nom de sa mère (Mi Chebérakh). */
    patientName: name,
    motherName: name.nullish(),
  }),
  z.object({
    type: z.literal("kashering"),
    villa: z.string().trim().min(1).max(120),
    arrivalAt: Timestamp.nullish(),
  }),
  z.object({
    type: z.literal("study"),
    topic: z.string().trim().max(200).nullish(),
    /** Préparation de Bar ou Bat Mitsva. */
    barMitzvah: z.boolean().default(false),
  }),
  z.object({ type: z.literal("other") }),
]);
export type RequestDetails = z.infer<typeof RequestDetails>;

export const LinkedItem = z.object({ kind: z.enum(["call", "event"]), id: Id });
export type LinkedItem = z.infer<typeof LinkedItem>;

export const RavRequest = z.object({
  id: Id,
  type: RequestType,
  details: RequestDetails,
  message: z.string(),
  preferredAt: Timestamp.nullable(),
  status: RequestStatus,
  /** Réponse de l'équipe, visible par le demandeur. */
  reply: z.string().nullable(),
  requester: UserRef,
  /** Téléphone du demandeur, visible par l'équipe seulement. */
  requesterPhone: z.string().nullable(),
  handledBy: UserRef.nullable(),
  linked: LinkedItem.nullable(),
  /** Date hébraïque du décès pour un yahrzeit, ex. "12 Kislev". */
  yahrzeitHebrew: z.string().nullable(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type RavRequest = z.infer<typeof RavRequest>;

export const RequestList = z.object({ requests: z.array(RavRequest) });
export type RequestList = z.infer<typeof RequestList>;

export const RequestListQuery = z.object({
  /** Équipe : "inbox" = toutes les demandes ; sinon seulement les siennes. */
  scope: z.enum(["mine", "inbox"]).default("mine"),
  status: RequestStatus.optional(),
});

export const CreateRequest = z.object({
  details: RequestDetails,
  message: z.string().trim().max(1000).default(""),
  preferredAt: Timestamp.nullable().default(null),
});
export type CreateRequest = z.infer<typeof CreateRequest>;

/** Accepter une demande : créer un appel, un événement, ou seulement répondre. */
export const AcceptRequest = z.discriminatedUnion("as", [
  z.object({ as: z.literal("call"), call: CreateCall, reply: z.string().trim().max(1000).optional() }),
  z.object({ as: z.literal("event"), event: CreateEvent, reply: z.string().trim().max(1000).optional() }),
  z.object({ as: z.literal("reply"), reply: z.string().trim().min(1).max(1000) }),
]);
export type AcceptRequest = z.infer<typeof AcceptRequest>;

export const DeclineRequest = z.object({ reply: z.string().trim().min(1).max(1000) });
export type DeclineRequest = z.infer<typeof DeclineRequest>;

export const AcceptRequestResult = z.object({
  request: RavRequest,
  linked: LinkedItem.nullable(),
});
export type AcceptRequestResult = z.infer<typeof AcceptRequestResult>;
