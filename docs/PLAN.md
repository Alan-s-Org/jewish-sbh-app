# Plan de code V1 : règles pour les lots

Le plan complet (fiches de lot, critères d'acceptation) est le [Plan de code V1](https://claude.ai/artifact/KchEzAcyTHBXpo3qFhHPuE).
Le besoin fonctionnel est dans le [Plan produit](https://claude.ai/artifact/YXZTtqH4fTT6MTvyDGBx5L) ;
le rendu attendu dans la [maquette](https://claude.ai/artifact/FNrrg82hRpRVH7Smhnfe3B) (copie : `docs/maquette/index.html`).
Ce fichier dit ce que le Lot 0 a posé et où chaque lot écrit.

## Ce que le Lot 0 a livré

- Monorepo pnpm : `apps/api` (Worker), `apps/web` (React + Vite), `packages/shared` (contrat, rôles, calendrier).
- **Contrat** : `packages/shared/src/routes.ts` liste les 48 routes (méthode, chemin, accès, lot, schémas zod d'entrée et de sortie).
  Résumé lisible : [CONTRACT.md](CONTRACT.md).
- **API** : `apps/api/src/app.ts` monte toutes les routes du registre. Pour chaque requête il vérifie l'accès,
  valide chemin, paramètres et corps avec le contrat, appelle le handler, puis valide la réponse.
  Sans handler, une route répond `501 not_implemented`.
- **Base** : `apps/api/src/db/schema.ts` (14 tables) et la migration `migrations/0000_init.sql`.
- **Connexion** : Sign in with Apple (`auth/apple.ts`, clés Apple via jose), connexion de dev (`DEV_AUTH=1`),
  sessions opaques de 30 jours stockées hachées (SHA-256), glissantes.
- **Rôles** : `packages/shared/src/roles.ts`. `team` = Rav, admin, ou relais dont les dates couvrent l'instant présent.
- **Notifications** : interface `Notifier` dans `apps/api/src/notify/index.ts`, implémentation qui journalise.
- **Calendrier** : signatures dans `packages/shared/src/calendar/index.ts`, qui lèvent `NotImplementedError`.
- **Cron** : `apps/api/src/cron.ts`, toutes les 15 minutes (purge des sessions expirées).
- Seed de développement, CI GitHub Actions (`pnpm check` + build de l'app).
- Depuis : tests E2E Playwright (`e2e/`), staging Cloudflare et aperçus par PR. Voir [CI.md](CI.md).

## Écrire un handler

Chaque lot remplit `apps/api/src/handlers/lot-<x>.ts` (et peut créer des fichiers dans `apps/api/src/handlers/<x>/`) :

```ts
import { and, eq } from "drizzle-orm";
import { calls } from "../db/schema";
import { notFound } from "../lib/errors";
import type { Handlers } from "./types";

export const handlers: Handlers = {
  "calls.get": async ({ params, user, db, now }) => {
    const row = await db.select().from(calls).where(eq(calls.id, params.id)).get();
    if (!row) throw notFound("Appel");
    return toCall(row, user, now); // doit respecter le schéma Call
  },
};
```

Le handler reçoit : `params`, `query`, `body` déjà validés et typés ; `user` (`CurrentUser`, jamais null hors routes publiques) ;
`db` (Drizzle) ; `env` ; `now` (à utiliser plutôt que `Date.now()`) ; `notify` ; `audit(action, target)` ; `c` (contexte Hono).
Il renvoie l'objet de réponse (ou une `Response` pour les routes `raw`). Pour une erreur : `throw new ApiError(code, message)`.

Tests : `apps/api/test/`, avec `makeClient()` et `devLogin()` de `test/helpers.ts`. Chaque fichier de test a sa base D1 neuve.

## Qui possède quels fichiers

| Lot | Fichiers                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------- |
| A   | `apps/api/src/handlers/lot-a.ts`, `handlers/a/`, `test/lot-a*.test.ts`                                                     |
| B   | `apps/api/src/handlers/lot-b.ts`, `handlers/b/`, `test/lot-b*.test.ts`                                                     |
| C   | `apps/api/src/handlers/lot-c.ts`, `handlers/c/`, `apps/api/src/notify/fcm.ts`, `apps/api/src/cron/`, `test/lot-c*.test.ts` |
| D   | `apps/api/src/handlers/lot-d.ts`, `handlers/d/`, `test/lot-d*.test.ts`                                                     |
| E   | `packages/shared/src/calendar/`, `packages/shared/test/calendar*.test.ts`, `apps/api/seed/content/`                        |
| F   | `apps/web/src/` sauf `features/minyan`, `events`, `requests`, `profile`, `admin`, `native`                                 |
| G   | `apps/web/src/features/{minyan,events,requests,profile}/`                                                                  |
| H   | `apps/web/src/features/admin/`                                                                                             |
| I   | `apps/web/capacitor.config.ts`, `apps/web/ios/`, `apps/web/src/native/`, `docs/IOS.md`                                     |

Fichiers partagés, avec leur règle :

- `packages/shared/src/schemas/` et `routes.ts` : **figés**. Un changement de contrat passe par une petite PR à part, validée avant de continuer.
- `apps/web/src/i18n/fr.json` et `en.json` : chaque lot ajoute ses clés sous son préfixe (`minyan.*`, `admin.*`…), sans toucher aux autres.
- `apps/api/migrations/` : une nouvelle migration par lot si besoin (`pnpm --filter @sbh/api db:generate`), jamais de modification d'une migration existante.
  Le schéma Drizzle (`db/schema.ts`) ne change qu'avec cette migration, dans la même PR.
- `apps/api/src/cron.ts` : ajouter ses tâches à la liste `cronTasks` (Lot C).
- `apps/api/src/notify/index.ts` : le Lot C appelle `setNotifierFactory` pour brancher FCM.
- `apps/api/src/lib/users.ts` : `isOnIsland` y est déjà ; le Lot A peut l'ajuster.

## Écarts avec le plan de code

- Tests API : `@cloudflare/vitest-plugin` (successeur de `vitest-pool-workers`, compatible vitest 5).
- Validation : faite par `app.ts` à partir du registre, sans `@hono/zod-validator`.
- `audit_log` et `notification_log` (dédoublonnage des envois du cron) sont déjà dans la migration initiale.
- Le fichier .ics est servi à `GET /events/:id/ics`.
- La migration initiale s'appelle `0000_init.sql` (numérotation drizzle-kit).

## Consignes communes à chaque fil

1. Travaille sur la branche `lot-<x>-<sujet>`, créée depuis `main` à jour.
2. Ne modifie que les fichiers de ton lot (tableau ci-dessus).
3. Ne change pas le contrat. S'il manque quelque chose, arrête-toi et décris le changement voulu.
4. Chaque route ou écran a ses tests. `pnpm check` doit passer avant la PR.
   Un parcours qui traverse l'app et l'API peut avoir son test E2E dans `e2e/tests/<lot>-<sujet>.spec.ts` ([CI.md](CI.md)).
5. Pas de nouvelle dépendance hors de la stack du plan sans le signaler dans la PR.
6. Aucun texte visible en dur : clés FR et EN.
7. Ouvre une PR vers `main`, en brouillon tant que ce n'est pas fini : ce qui est fait, ce qui ne l'est pas, comment tester.
8. Termine par les critères d'acceptation de ta fiche, cochés ou non, avec la preuve.

Un fil ne fusionne jamais sa propre PR.
