# Contrat de l'API

Source de vérité : `packages/shared/src/routes.ts` (schémas zod dans `packages/shared/src/schemas/`).
Ce tableau est un résumé ; en cas d'écart, le code fait foi.

Accès : `public` sans session, `member` connecté, `team` Rav + admins + relais dans leurs dates, `rav` Rav seulement.

## Lot 0 — socle (fait)

| Route         | Méthode | Chemin         | Accès  | Corps          | Réponse    | Rôle                                              |
| ------------- | ------- | -------------- | ------ | -------------- | ---------- | ------------------------------------------------- |
| `auth.apple`  | POST    | `/auth/apple`  | public | AppleAuthInput | AuthResult | Connexion avec le jeton Sign in with Apple        |
| `auth.dev`    | POST    | `/auth/dev`    | public | DevAuthInput   | AuthResult | Connexion de développement (DEV_AUTH=1 seulement) |
| `auth.logout` | POST    | `/auth/logout` | member | —              | Ok         | Ferme la session en cours                         |
| `me.get`      | GET     | `/me`          | member | —              | Me         | Le membre connecté                                |

## Lot A — profil, présence, minyane

| Route               | Méthode | Chemin                   | Accès  | Corps         | Réponse            | Rôle                                                                              |
| ------------------- | ------- | ------------------------ | ------ | ------------- | ------------------ | --------------------------------------------------------------------------------- |
| `me.update`         | PATCH   | `/me`                    | member | UpdateMe      | Me                 | Modifier son profil                                                               |
| `me.delete`         | DELETE  | `/me`                    | member | —             | Ok                 | Supprimer son compte et ses données                                               |
| `me.location`       | POST    | `/me/location`           | member | LocationInput | LocationResult     | Position à l'ouverture de l'app ; seule la date « sur l'île jusqu'au » est gardée |
| `calls.list`        | GET     | `/calls`                 | member | —             | CallList           | Appels ouverts ou confirmés                                                       |
| `calls.get`         | GET     | `/calls/:id`             | member | —             | CallSchema         | Un appel                                                                          |
| `calls.create`      | POST    | `/calls`                 | team   | CreateCall    | CallSchema         | Lancer un appel et notifier les membres sur l'île                                 |
| `calls.cancel`      | POST    | `/calls/:id/cancel`      | team   | CancelCall    | CallSchema         | Annuler un appel et prévenir ceux qui viennent                                    |
| `calls.respond`     | POST    | `/calls/:id/respond`     | member | RespondCall   | CallSchema         | Je viens / je ne viens pas ; au 10e oui                                           |
| `calls.suggestions` | GET     | `/calls/:id/suggestions` | team   | —             | CallSuggestionList | Qui appeler : habitués sur l'île sans réponse                                     |
| `arrivals.list`     | GET     | `/arrivals`              | team   | —             | ArrivalList        | Arrivées prévues dans les 14 prochains jours                                      |

## Lot B — demandes, événements, contenu, photos

| Route                       | Méthode | Chemin                          | Accès  | Corps              | Réponse             | Rôle                                             |
| --------------------------- | ------- | ------------------------------- | ------ | ------------------ | ------------------- | ------------------------------------------------ |
| `requests.list`             | GET     | `/requests`                     | member | —                  | RequestList         | Mes demandes                                     |
| `requests.get`              | GET     | `/requests/:id`                 | member | —                  | RavRequest          | Une demande (la sienne                           |
| `requests.create`           | POST    | `/requests`                     | member | CreateRequest      | RavRequest          | Envoyer une demande au Rav                       |
| `requests.accept`           | POST    | `/requests/:id/accept`          | team   | AcceptRequest      | AcceptRequestResult | Accepter en créant un appel ou un événement      |
| `requests.decline`          | POST    | `/requests/:id/decline`         | team   | DeclineRequest     | RavRequest          | Refuser avec un message                          |
| `events.list`               | GET     | `/events`                       | member | —                  | EventList           | Événements à venir                               |
| `events.get`                | GET     | `/events/:id`                   | member | —                  | EventSchema         | Un événement                                     |
| `events.ics`                | GET     | `/events/:id/ics`               | public | —                  | raw                 | Fichier .ics pour l'ajout au calendrier          |
| `events.create`             | POST    | `/events`                       | team   | CreateEvent        | EventSchema         | Créer un événement                               |
| `events.update`             | PATCH   | `/events/:id`                   | team   | UpdateEvent        | EventSchema         | Modifier un événement                            |
| `events.delete`             | DELETE  | `/events/:id`                   | team   | —                  | Ok                  | Supprimer un événement                           |
| `events.respond`            | POST    | `/events/:id/respond`           | member | RespondEvent       | EventSchema         | Oui / peut-être / non                            |
| `events.dedication.propose` | POST    | `/events/:id/dedication`        | member | ProposeDedication  | EventSchema         | Proposer une dédicace de Kiddouch (après le don) |
| `events.dedication.review`  | POST    | `/events/:id/dedication/review` | team   | ReviewDedication   | EventSchema         | Valider ou retirer la dédicace                   |
| `announcements.list`        | GET     | `/announcements`                | member | —                  | AnnouncementList    | Les 20 dernières annonces                        |
| `announcements.create`      | POST    | `/announcements`                | team   | CreateAnnouncement | Announcement        | Envoyer une annonce                              |
| `pages.list`                | GET     | `/pages`                        | public | —                  | PageList            | Pages d'infos et textes de prière                |
| `pages.get`                 | GET     | `/pages/:slug`                  | public | —                  | Page                | Une page                                         |
| `pages.upsert`              | PUT     | `/pages/:slug`                  | team   | UpsertPage         | Page                | Créer ou modifier une page                       |
| `uploads.create`            | POST    | `/uploads`                      | team   | binary             | UploadResult        | Envoyer une photo (JPEG                          |
| `media.get`                 | GET     | `/media/:key`                   | public | —                  | raw                 | Servir une photo depuis R2                       |

## Lot C — appareils et push

| Route                | Méthode | Chemin            | Accès  | Corps          | Réponse | Rôle                                              |
| -------------------- | ------- | ----------------- | ------ | -------------- | ------- | ------------------------------------------------- |
| `devices.register`   | POST    | `/devices`        | member | RegisterDevice | Ok      | Enregistrer le jeton de notification du téléphone |
| `devices.unregister` | DELETE  | `/devices/:token` | member | —              | Ok      | Oublier un jeton de notification                  |

## Lot D — équipe, relais, annuaire

| Route                    | Méthode | Chemin                         | Accès | Corps       | Réponse        | Rôle                                                    |
| ------------------------ | ------- | ------------------------------ | ----- | ----------- | -------------- | ------------------------------------------------------- |
| `team.users`             | GET     | `/users`                       | rav   | —           | TeamUserList   | Tous les membres                                        |
| `team.role`              | PATCH   | `/users/:id/role`              | rav   | UpdateRole  | TeamUser       | Nommer ou retirer un admin                              |
| `relays.list`            | GET     | `/relays`                      | team  | —           | RelayList      | Relais passés                                           |
| `relays.create`          | POST    | `/relays`                      | rav   | CreateRelay | Relay          | Nommer un relais avec ses dates                         |
| `relays.delete`          | DELETE  | `/relays/:id`                  | rav   | —           | Ok             | Retirer un relais                                       |
| `directory.list`         | GET     | `/directory`                   | team  | —           | DirectoryList  | Annuaire des locaux (membres qui ont donné leur accord) |
| `directory.notes.list`   | GET     | `/directory/:id/notes`         | team  | —           | MemberNoteList | Notes du Rav sur un membre                              |
| `directory.notes.create` | POST    | `/directory/:id/notes`         | team  | NoteInput   | MemberNote     | Ajouter une note                                        |
| `directory.notes.update` | PATCH   | `/directory/:id/notes/:noteId` | team  | NoteInput   | MemberNote     | Modifier une note                                       |
| `directory.notes.delete` | DELETE  | `/directory/:id/notes/:noteId` | team  | —           | Ok             | Supprimer une note                                      |
| `audit.list`             | GET     | `/audit`                       | rav   | —           | AuditList      | Journal des actions de l'équipe                         |

## Erreurs

Toutes les erreurs ont la forme `{ "error": { "code", "message", "details?" } }`.
Codes : `bad_request` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict` 409, `too_large` 413, `internal` 500, `not_implemented` 501 (route pas encore livrée par son lot).
