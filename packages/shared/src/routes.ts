import type { z } from "zod";
import { AppleAuthInput, AuthResult, DevAuthInput } from "./schemas/auth";
import {
  CallList,
  Call as CallSchema,
  CallSuggestionList,
  CancelCall,
  CreateCall,
  RespondCall,
} from "./schemas/calls";
import type { Access } from "./schemas/common";
import { IdParams, Ok } from "./schemas/common";
import {
  Announcement,
  AnnouncementList,
  CreateAnnouncement,
  MediaParams,
  Page,
  PageList,
  PageListQuery,
  SlugParams,
  UploadResult,
  UpsertPage,
} from "./schemas/content";
import {
  CreateEvent,
  EventList,
  EventListQuery,
  Event as EventSchema,
  ProposeDedication,
  RespondEvent,
  ReviewDedication,
  UpdateEvent,
} from "./schemas/events";
import {
  ArrivalList,
  DeviceParams,
  LocationInput,
  LocationResult,
  Me,
  RegisterDevice,
  UpdateMe,
} from "./schemas/me";
import {
  AcceptRequest,
  AcceptRequestResult,
  CreateRequest,
  DeclineRequest,
  RavRequest,
  RequestList,
  RequestListQuery,
} from "./schemas/requests";
import {
  AuditList,
  CreateRelay,
  DirectoryList,
  DirectoryQuery,
  MemberNote,
  MemberNoteList,
  NoteInput,
  NoteParams,
  Relay,
  RelayList,
  TeamUser,
  TeamUserList,
  UpdateRole,
} from "./schemas/team";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Lot du plan de code qui implémente la route. */
export type Lot = "0" | "A" | "B" | "C" | "D";

export interface RouteDef {
  method: Method;
  /** Chemin au format Hono, ex. "/calls/:id/respond". */
  path: string;
  access: Access;
  lot: Lot;
  summary: string;
  params?: z.ZodType;
  query?: z.ZodType;
  /** Corps JSON validé. "binary" : corps brut (photo). */
  body?: z.ZodType | "binary";
  /** Réponse JSON validée en test. "raw" : le handler renvoie lui-même une Response (fichier .ics, image). */
  response: z.ZodType | "raw";
}

const def = <const T extends RouteDef>(r: T) => r;

/**
 * Le contrat de l'API. Une entrée par route ; l'API monte toutes ces routes,
 * et l'app en déduit un client typé. Ne pas modifier hors d'une PR de contrat.
 */
export const routes = {
  // ── Lot 0 : connexion ────────────────────────────────────
  "auth.apple": def({
    method: "POST",
    path: "/auth/apple",
    access: "public",
    lot: "0",
    summary: "Connexion avec le jeton Sign in with Apple",
    body: AppleAuthInput,
    response: AuthResult,
  }),
  "auth.dev": def({
    method: "POST",
    path: "/auth/dev",
    access: "public",
    lot: "0",
    summary: "Connexion de développement (DEV_AUTH=1 seulement)",
    body: DevAuthInput,
    response: AuthResult,
  }),
  "auth.logout": def({
    method: "POST",
    path: "/auth/logout",
    access: "member",
    lot: "0",
    summary: "Ferme la session en cours",
    response: Ok,
  }),

  // ── Lot A : profil, présence, minyane ────────────────────
  "me.get": def({
    method: "GET",
    path: "/me",
    access: "member",
    lot: "0",
    summary: "Le membre connecté",
    response: Me,
  }),
  "me.update": def({
    method: "PATCH",
    path: "/me",
    access: "member",
    lot: "A",
    summary: "Modifier son profil, ses dates de séjour, son accord pour l'annuaire",
    body: UpdateMe,
    response: Me,
  }),
  "me.delete": def({
    method: "DELETE",
    path: "/me",
    access: "member",
    lot: "A",
    summary: "Supprimer son compte et ses données",
    response: Ok,
  }),
  "me.location": def({
    method: "POST",
    path: "/me/location",
    access: "member",
    lot: "A",
    summary: "Position à l'ouverture de l'app ; seule la date « sur l'île jusqu'au » est gardée",
    body: LocationInput,
    response: LocationResult,
  }),
  "calls.list": def({
    method: "GET",
    path: "/calls",
    access: "member",
    lot: "A",
    summary: "Appels ouverts ou confirmés, à venir",
    response: CallList,
  }),
  "calls.get": def({
    method: "GET",
    path: "/calls/:id",
    access: "member",
    lot: "A",
    summary: "Un appel",
    params: IdParams,
    response: CallSchema,
  }),
  "calls.create": def({
    method: "POST",
    path: "/calls",
    access: "team",
    lot: "A",
    summary: "Lancer un appel et notifier les membres sur l'île",
    body: CreateCall,
    response: CallSchema,
  }),
  "calls.cancel": def({
    method: "POST",
    path: "/calls/:id/cancel",
    access: "team",
    lot: "A",
    summary: "Annuler un appel et prévenir ceux qui viennent",
    params: IdParams,
    body: CancelCall,
    response: CallSchema,
  }),
  "calls.respond": def({
    method: "POST",
    path: "/calls/:id/respond",
    access: "member",
    lot: "A",
    summary: "Je viens / je ne viens pas ; au 10e oui, l'appel est confirmé",
    params: IdParams,
    body: RespondCall,
    response: CallSchema,
  }),
  "calls.suggestions": def({
    method: "GET",
    path: "/calls/:id/suggestions",
    access: "team",
    lot: "A",
    summary: "Qui appeler : habitués sur l'île sans réponse",
    params: IdParams,
    response: CallSuggestionList,
  }),
  "arrivals.list": def({
    method: "GET",
    path: "/arrivals",
    access: "team",
    lot: "A",
    summary: "Arrivées prévues dans les 14 prochains jours",
    response: ArrivalList,
  }),

  // ── Lot B : demandes, événements, annonces, pages, photos ─
  "requests.list": def({
    method: "GET",
    path: "/requests",
    access: "member",
    lot: "B",
    summary: "Mes demandes, ou la boîte de l'équipe (scope=inbox)",
    query: RequestListQuery,
    response: RequestList,
  }),
  "requests.get": def({
    method: "GET",
    path: "/requests/:id",
    access: "member",
    lot: "B",
    summary: "Une demande (la sienne, ou toute demande pour l'équipe)",
    params: IdParams,
    response: RavRequest,
  }),
  "requests.create": def({
    method: "POST",
    path: "/requests",
    access: "member",
    lot: "B",
    summary: "Envoyer une demande au Rav",
    body: CreateRequest,
    response: RavRequest,
  }),
  "requests.accept": def({
    method: "POST",
    path: "/requests/:id/accept",
    access: "team",
    lot: "B",
    summary: "Accepter en créant un appel ou un événement, ou en répondant",
    params: IdParams,
    body: AcceptRequest,
    response: AcceptRequestResult,
  }),
  "requests.decline": def({
    method: "POST",
    path: "/requests/:id/decline",
    access: "team",
    lot: "B",
    summary: "Refuser avec un message",
    params: IdParams,
    body: DeclineRequest,
    response: RavRequest,
  }),
  "events.list": def({
    method: "GET",
    path: "/events",
    access: "member",
    lot: "B",
    summary: "Événements à venir",
    query: EventListQuery,
    response: EventList,
  }),
  "events.get": def({
    method: "GET",
    path: "/events/:id",
    access: "member",
    lot: "B",
    summary: "Un événement",
    params: IdParams,
    response: EventSchema,
  }),
  "events.ics": def({
    method: "GET",
    path: "/events/:id/ics",
    access: "public",
    lot: "B",
    summary: "Fichier .ics pour l'ajout au calendrier",
    params: IdParams,
    response: "raw",
  }),
  "events.create": def({
    method: "POST",
    path: "/events",
    access: "team",
    lot: "B",
    summary: "Créer un événement",
    body: CreateEvent,
    response: EventSchema,
  }),
  "events.update": def({
    method: "PATCH",
    path: "/events/:id",
    access: "team",
    lot: "B",
    summary: "Modifier un événement",
    params: IdParams,
    body: UpdateEvent,
    response: EventSchema,
  }),
  "events.delete": def({
    method: "DELETE",
    path: "/events/:id",
    access: "team",
    lot: "B",
    summary: "Supprimer un événement",
    params: IdParams,
    response: Ok,
  }),
  "events.respond": def({
    method: "POST",
    path: "/events/:id/respond",
    access: "member",
    lot: "B",
    summary: "Oui / peut-être / non",
    params: IdParams,
    body: RespondEvent,
    response: EventSchema,
  }),
  "events.dedication.propose": def({
    method: "POST",
    path: "/events/:id/dedication",
    access: "member",
    lot: "B",
    summary: "Proposer une dédicace de Kiddouch (après le don)",
    params: IdParams,
    body: ProposeDedication,
    response: EventSchema,
  }),
  "events.dedication.review": def({
    method: "POST",
    path: "/events/:id/dedication/review",
    access: "team",
    lot: "B",
    summary: "Valider ou retirer la dédicace",
    params: IdParams,
    body: ReviewDedication,
    response: EventSchema,
  }),
  "announcements.list": def({
    method: "GET",
    path: "/announcements",
    access: "member",
    lot: "B",
    summary: "Les 20 dernières annonces",
    response: AnnouncementList,
  }),
  "announcements.create": def({
    method: "POST",
    path: "/announcements",
    access: "team",
    lot: "B",
    summary: "Envoyer une annonce",
    body: CreateAnnouncement,
    response: Announcement,
  }),
  "pages.list": def({
    method: "GET",
    path: "/pages",
    access: "public",
    lot: "B",
    summary: "Pages d'infos et textes de prière",
    query: PageListQuery,
    response: PageList,
  }),
  "pages.get": def({
    method: "GET",
    path: "/pages/:slug",
    access: "public",
    lot: "B",
    summary: "Une page",
    params: SlugParams,
    response: Page,
  }),
  "pages.upsert": def({
    method: "PUT",
    path: "/pages/:slug",
    access: "team",
    lot: "B",
    summary: "Créer ou modifier une page",
    params: SlugParams,
    body: UpsertPage,
    response: Page,
  }),
  "uploads.create": def({
    method: "POST",
    path: "/uploads",
    access: "team",
    lot: "B",
    summary: "Envoyer une photo (JPEG, PNG, WebP, 5 Mo max) ; Content-Type = type de l'image",
    body: "binary",
    response: UploadResult,
  }),
  "media.get": def({
    method: "GET",
    path: "/media/:key",
    access: "public",
    lot: "B",
    summary: "Servir une photo depuis R2",
    params: MediaParams,
    response: "raw",
  }),

  // ── Lot C : appareils ────────────────────────────────────
  "devices.register": def({
    method: "POST",
    path: "/devices",
    access: "member",
    lot: "C",
    summary: "Enregistrer le jeton de notification du téléphone",
    body: RegisterDevice,
    response: Ok,
  }),
  "devices.unregister": def({
    method: "DELETE",
    path: "/devices/:token",
    access: "member",
    lot: "C",
    summary: "Oublier un jeton de notification",
    params: DeviceParams,
    response: Ok,
  }),

  // ── Lot D : équipe et annuaire ───────────────────────────
  "team.users": def({
    method: "GET",
    path: "/users",
    access: "rav",
    lot: "D",
    summary: "Tous les membres, pour gérer les rôles",
    response: TeamUserList,
  }),
  "team.role": def({
    method: "PATCH",
    path: "/users/:id/role",
    access: "rav",
    lot: "D",
    summary: "Nommer ou retirer un admin",
    params: IdParams,
    body: UpdateRole,
    response: TeamUser,
  }),
  "relays.list": def({
    method: "GET",
    path: "/relays",
    access: "team",
    lot: "D",
    summary: "Relais passés, en cours et à venir",
    response: RelayList,
  }),
  "relays.create": def({
    method: "POST",
    path: "/relays",
    access: "rav",
    lot: "D",
    summary: "Nommer un relais avec ses dates",
    body: CreateRelay,
    response: Relay,
  }),
  "relays.delete": def({
    method: "DELETE",
    path: "/relays/:id",
    access: "rav",
    lot: "D",
    summary: "Retirer un relais",
    params: IdParams,
    response: Ok,
  }),
  "directory.list": def({
    method: "GET",
    path: "/directory",
    access: "team",
    lot: "D",
    summary: "Annuaire des locaux (membres qui ont donné leur accord)",
    query: DirectoryQuery,
    response: DirectoryList,
  }),
  "directory.notes.list": def({
    method: "GET",
    path: "/directory/:id/notes",
    access: "team",
    lot: "D",
    summary: "Notes du Rav sur un membre",
    params: IdParams,
    response: MemberNoteList,
  }),
  "directory.notes.create": def({
    method: "POST",
    path: "/directory/:id/notes",
    access: "team",
    lot: "D",
    summary: "Ajouter une note",
    params: IdParams,
    body: NoteInput,
    response: MemberNote,
  }),
  "directory.notes.update": def({
    method: "PATCH",
    path: "/directory/:id/notes/:noteId",
    access: "team",
    lot: "D",
    summary: "Modifier une note",
    params: NoteParams,
    body: NoteInput,
    response: MemberNote,
  }),
  "directory.notes.delete": def({
    method: "DELETE",
    path: "/directory/:id/notes/:noteId",
    access: "team",
    lot: "D",
    summary: "Supprimer une note",
    params: NoteParams,
    response: Ok,
  }),
  "audit.list": def({
    method: "GET",
    path: "/audit",
    access: "rav",
    lot: "D",
    summary: "Journal des actions de l'équipe",
    response: AuditList,
  }),
} as const satisfies Record<string, RouteDef>;

export type Routes = typeof routes;
export type RouteId = keyof Routes;

type Infer<T> = T extends z.ZodType ? z.infer<T> : never;
type InferIn<T> = T extends z.ZodType ? z.input<T> : never;

/** Types d'une route, côté serveur (après validation) et côté client (avant). */
export type RouteParams<K extends RouteId> = Routes[K] extends { params: infer P } ? Infer<P> : undefined;
export type RouteQuery<K extends RouteId> = Routes[K] extends { query: infer Q } ? Infer<Q> : undefined;
export type RouteBody<K extends RouteId> = Routes[K] extends { body: infer B }
  ? B extends "binary"
    ? ArrayBuffer
    : Infer<B>
  : undefined;
export type RouteResponse<K extends RouteId> = Routes[K]["response"] extends "raw"
  ? Response
  : Infer<Routes[K]["response"]>;

export type RouteQueryInput<K extends RouteId> = Routes[K] extends { query: infer Q }
  ? InferIn<Q>
  : undefined;
export type RouteBodyInput<K extends RouteId> = Routes[K] extends { body: infer B }
  ? B extends "binary"
    ? Blob
    : InferIn<B>
  : undefined;

/** Remplit un chemin Hono avec ses paramètres : buildPath("/calls/:id", { id }) → "/calls/…". */
export function buildPath(path: string, params?: Record<string, string>): string {
  return path.replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const v = params?.[name];
    if (v === undefined) throw new Error(`Paramètre manquant : ${name}`);
    return encodeURIComponent(v);
  });
}
