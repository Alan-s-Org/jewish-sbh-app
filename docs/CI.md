# CI, tests E2E, staging et aperçus

Ce qui tourne tout seul sur GitHub Actions et sur Cloudflare, et comment s'en servir.

| Workflow                                                | Quand                                                            | Ce qu'il fait                                                    |
| ------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| [`ci.yml`](../.github/workflows/ci.yml)                 | chaque PR, chaque fusion dans `main`                             | types, lint, tests, build, migrations à jour, tests E2E          |
| [`staging.yml`](../.github/workflows/staging.yml)       | fusion dans `main`, PR avec le label `deploy-staging`, à la main | migre la base, déploie le staging (app web + API), puis le teste |
| [`preview.yml`](../.github/workflows/preview.yml)       | chaque PR                                                        | un aperçu de la PR sur Cloudflare, adresses en commentaire       |
| [`production.yml`](../.github/workflows/production.yml) | à la main seulement, depuis `main`                               | migre la base et déploie l'API de production, puis la vérifie    |

## Accès à donner (une seule fois)

Les déploiements ont besoin d'un secret GitHub. Sans lui, la CI reste verte : le staging et les aperçus sont
simplement sautés, avec un avertissement dans le résumé du workflow.

| Secret GitHub                 | Obligatoire | Contenu                                                                                            |
| ----------------------------- | ----------- | -------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`        | oui         | Jeton d'API Cloudflare (voir ci-dessous)                                                           |
| `FCM_SERVICE_ACCOUNT_STAGING` | non         | JSON du compte de service Firebase. Sans lui, les notifications du staging sont juste journalisées |
| `CLOUDFLARE_ACCOUNT_ID`       | non         | Seulement si le jeton donne accès à plusieurs comptes Cloudflare                                   |
| `RAV_EMAILS`                  | production  | E-mails des comptes Apple qui reçoivent le rôle Rav, séparés par des virgules                      |
| `FCM_SERVICE_ACCOUNT`         | production  | JSON du compte de service Firebase de production, pour envoyer les notifications                   |

1. Créer le jeton : [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens),
   **Create Token**, modèle **Edit Cloudflare Workers**, puis ajouter la permission **Account > D1 > Edit**.
   Limiter « Account Resources » au compte qui héberge l'app.
2. Le coller dans GitHub : **Settings > Secrets and variables > Actions > New repository secret**
   ([lien direct](https://github.com/n0de0ne/jewish-sbh-app/settings/secrets/actions/new)), nom `CLOUDFLARE_API_TOKEN`.

**Le dépôt est public.** Rien qui identifie le compte Cloudflare n'y est écrit : ni son identifiant, ni son
sous-domaine `workers.dev` (noté `<sous-domaine>` dans ce document). Les workflows les retrouvent avec le jeton
([`cloudflare-env.sh`](../.github/scripts/cloudflare-env.sh)) et les masquent (`***`) dans les journaux, les
résumés et les commentaires de PR, qui sont publics eux aussi. Si le dépôt repasse en privé, les adresses
complètes s'affichent d'elles-mêmes. Le sous-domaine se lit dans le tableau de bord Cloudflare (Workers & Pages).

## CI

Deux jobs en parallèle sur chaque PR :

- **Types, lint, tests** : `pnpm typecheck`, `pnpm lint`, `pnpm test`, build de l'app web, puis vérifie que
  `db/schema.ts` n'a pas changé sans migration (`drizzle-kit generate` ne doit rien produire).
- **E2E (Playwright)** : voir ci-dessous. En cas d'échec, le rapport HTML et les traces sont gardés 7 jours
  (artefact `rapport-e2e` du run).

## Tests E2E

Dossier [`e2e/`](../e2e) (Playwright, Chromium au gabarit d'un téléphone). Trois cibles, choisies par `E2E_TARGET` :

| Cible            | Commande                            | Ce qui tourne                                                                                    |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------ |
| `stack` (défaut) | `pnpm e2e`                          | app web construite + API `wrangler dev` sur une base D1 neuve, migrée et seedée (`seed/dev.sql`) |
| `mock`           | `pnpm e2e:mock`                     | app web seule sur le faux serveur MSW (`VITE_MOCK=1`, Lot F), sans API                           |
| `remote`         | `pnpm --filter @sbh/e2e e2e:remote` | un environnement déployé, donné par `E2E_WEB_URL` et `E2E_API_URL`                               |

Première fois sur un poste : `pnpm --filter @sbh/e2e exec playwright install chromium`.
Playwright lance et arrête les serveurs lui-même (API sur le port 8788, app web sur 4173 ou 4174), sans toucher
à la base locale de développement (état dans `apps/api/.wrangler/e2e`). Hors CI, il réutilise un serveur déjà
ouvert sur ces ports : en cas de résultat étrange, vérifier qu'il n'en reste pas un d'un run précédent.

Écrire un test :

- un fichier par sujet dans `e2e/tests/`, nommé `<lot>-<sujet>.spec.ts` pour les lots (ex. `g-minyan.spec.ts`) ;
- importer `test` et `expect` depuis `e2e/support/fixtures.ts` : un test échoue aussi si la page lève une exception ;
- `signIn(page, "David")` connecte par l'écran de connexion de test ; `devLogin(request, "Nom", "rav")` par l'API ;
- un test doit passer sur les trois cibles, ou dire pourquoi il en saute une (`test.skip(!hasApi, "…")`) ;
- les comptes du seed (`Rav`, `David`, `Sarah`…) existent partout ; un test qui crée des données utilise un
  nom qui commence par `E2E`, car sur le staging rien n'est effacé entre deux runs.

## Staging

| Quoi      | Où                                                                            |
| --------- | ----------------------------------------------------------------------------- |
| App web   | `https://jewish-sbh-staging.<sous-domaine>.workers.dev`                       |
| API       | `https://jewish-sbh-staging.<sous-domaine>.workers.dev/api`                   |
| Worker    | `jewish-sbh-staging` (`env.staging` de `apps/api/wrangler.jsonc`), cron actif |
| Base D1   | `jewish-sbh-staging`                                                          |
| Bucket R2 | `jewish-sbh-media-staging`                                                    |
| Accès     | Cloudflare Access, application « Jewish SBH Staging » (Zero Trust du compte)  |

Le staging est **un seul Worker** ([`apps/api/src/staging.ts`](../apps/api/src/staging.ts)) : l'app web à la
racine, l'API sous `/api`. Il n'a **pas de connexion Apple** : on y entre avec un prénom (connexion de test,
`DEV_AUTH=1`), ce qui laisse aussi choisir son rôle. Il est donc fermé par Cloudflare Access.

À chaque fusion dans `main`, `staging.yml` :

1. relance `pnpm check` ;
2. applique les migrations D1 en attente (`wrangler d1 migrations apply DB --env staging --remote`) ;
3. construit l'app web contre l'API du staging, sans connexion Apple ;
4. déploie le Worker (app web + API), avec le secret FCM s'il est fourni, et lui donne son adresse
   (`PUBLIC_URL`) et les réglages Access (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`) ;
5. charge les données de démonstration si la base est vide (`seed/dev.sql`, puis `seed/content/*.sql`) ;
6. vérifie que le staging répond avec le jeton de service, et qu'une requête sans identification est renvoyée
   vers la page de connexion d'Access, pour l'app web comme pour l'API. Sinon le workflow échoue ;
7. lance les tests E2E contre le staging, dans le même job pour qu'aucun autre déploiement ne passe pendant les tests.

### Cloudflare Access

- **Qui entre.** Les personnes listées dans les règles de l'application « Jewish SBH Staging » (tableau de bord
  Cloudflare > Zero Trust > Access > Applications). Elles reçoivent un code par e-mail, valable 30 jours sur
  l'appareil. Pour ajouter quelqu'un : ajouter son e-mail à une règle « Allow » de l'application.
- **La CI entre** avec un jeton de service Access, `jewish-sbh-staging-ci` (règle « Jewish SBH – staging CI »).
  Il n'est pas dans les secrets GitHub : il est rangé, avec l'équipe Zero Trust et l'audience de l'application,
  dans l'espace KV `jewish-sbh-ci` du compte Cloudflare, que les workflows lisent avec `CLOUDFLARE_API_TOKEN`
  ([`cloudflare-env.sh`](../.github/scripts/cloudflare-env.sh), `ACCESS=1`) et masquent dans les journaux. Le
  modèle « Edit Cloudflare Workers » du jeton d'API donne déjà la lecture de KV.
- **Une seule adresse pour l'app web et l'API**, parce que le navigateur n'envoie le cookie d'Access qu'à
  l'adresse où la personne s'est identifiée. Avec une API à une autre adresse, ses appels seraient refusés.
- **Deux verrous.** Access filtre à l'entrée, et le Worker vérifie lui-même, sur chaque appel à `/api`, le jeton
  signé qu'Access ajoute aux requêtes qu'il laisse passer
  ([`apps/api/src/auth/access.ts`](../apps/api/src/auth/access.ts)). Si l'application Access est supprimée ou
  mal réglée, l'API du staging répond 403 au lieu de s'ouvrir.
- **L'app iPhone ne peut pas appeler le staging** : elle n'a pas de cookie Access. Pour l'essayer, utiliser une
  API locale (`pnpm --filter @sbh/api dev`) ou la production.
- Renouveler ou remplacer le jeton de service : en créer un nouveau dans Zero Trust, le mettre dans la règle
  « Jewish SBH – staging CI », puis écrire son identifiant et son secret dans l'espace KV
  (`staging-access-client-id`, `staging-access-client-secret`). Le jeton actuel expire en décembre 2036.

À savoir :

- **Données fictives seulement**, même derrière Access : toute personne autorisée peut entrer avec n'importe
  quel prénom et n'importe quel rôle.
- **Essayer une PR avant de la fusionner** : poser le label `deploy-staging` sur la PR. Elle est déployée sur le
  staging à chaque push, migrations comprises, jusqu'au prochain déploiement de `main`.
- **Recharger les données de démonstration** : onglet Actions > Staging > Run workflow, cocher « reseed ».
  Cela efface appels, événements et sessions du staging.
- Les tests E2E laissent deux comptes sur le staging : `E2E Membre` et `E2E Rav`.
- Un déploiement à la fois ; si plusieurs attendent, le plus récent gagne.
- Pour déployer à la main, passer par l'onglet Actions (Staging > Run workflow) plutôt que par `wrangler deploy`
  sur un poste : `PUBLIC_URL` et les réglages Access ne sont pas dans `wrangler.jsonc`, c'est le workflow qui
  les passe (`--var`). Un `wrangler deploy --env staging` nu les viderait, et l'API du staging refuserait tout.
- Lancer les tests E2E contre le staging depuis un poste : en plus de `E2E_WEB_URL` et `E2E_API_URL`, donner
  `CF_ACCESS_CLIENT_ID` et `CF_ACCESS_CLIENT_SECRET`. Les traces Playwright sont alors coupées, car elles
  garderaient le jeton.

## Aperçus par PR

Chaque PR reçoit un commentaire avec ses adresses, mis à jour à chaque push :

- **App web** `https://pr-<n>-jewish-sbh-staging.<sous-domaine>.workers.dev`, avec l'API de la PR sous `/api` ;
- **App web sur le faux serveur** `https://pr-<n>-mock-jewish-sbh-staging.<sous-domaine>.workers.dev`
  (quand le Lot F est là) : aucune API, données d'exemple, pratique pour relire un écran dont l'API n'est pas
  encore fusionnée.

Ce sont des versions du Worker du staging, téléversées sans être mises en service
(`wrangler versions upload --preview-alias pr-<n>`) : le staging ne change pas. Limites :

- l'aperçu de l'API lit **la base D1 et le bucket R2 du staging**. Une migration ajoutée par la PR n'y est pas
  appliquée (le commentaire le signale) ; pour la tester, utiliser le label `deploy-staging` ;
- le cron ne tourne pas sur un aperçu ;
- un aperçu est derrière Cloudflare Access, comme le staging : la même application Access couvre
  `*-jewish-sbh-staging.<sous-domaine>.workers.dev` ;
- il faut que le staging ait été déployé au moins une fois.

## Production

La production, c'est l'API (Worker `jewish-sbh-api`, base D1 `jewish-sbh`, bucket R2 `jewish-sbh-media`, section
`env.production` de `apps/api/wrangler.jsonc`) et l'app web (Worker `jewish-sbh-web`,
`apps/web/wrangler.jsonc`), à `https://jewish-sbh-web.<sous-domaine>.workers.dev`. L'app web de production n'a que
« Se connecter avec Apple » : pas de connexion de test. L'app iPhone appellera la même API.

Mettre en production : onglet **Actions > Production > Run workflow**, branche `main`, écrire `production` dans
le champ de confirmation. Rien ne part en production tout seul. Le workflow :

1. refuse de tourner ailleurs que sur `main` ou sans la confirmation ;
2. relance types, lint et tests ;
3. applique les migrations D1 en attente ;
4. pose sur le Worker le secret `FCM_SERVICE_ACCOUNT` s'il existe dans GitHub, et avertit s'il manque, lui ou
   `RAV_EMAILS` ;
5. déploie l'API avec `PUBLIC_URL` à l'adresse de la production, `RAV_EMAILS` lu dans le secret GitHub et
   `DEV_AUTH` forcé à `0` ;
6. charge le contenu de départ (`seed/content/*.sql`) si la table `pages` est vide, ou si la case « Recharger
   le contenu de départ » est cochée. Jamais les données de démonstration (`seed/dev.sql`) ;
7. construit l'app web (`VITE_DEV_AUTH=0`, `VITE_APPLE_SERVICE_ID`) et la déploie ; l'API reçoit son adresse
   dans `CORS_ORIGINS` ;
8. vérifie que `/health` répond, que la connexion de test est fermée (`/auth/dev` répond 404), que `/me`
   sans session répond 401, que l'app web répond et que l'API accepte son origine.

À savoir :

- `RAV_EMAILS` doit être posé **avant** la première connexion du Rav : le rôle est donné à la création du compte.
  L'e-mail est celui que le compte Apple transmet à l'app ; si le Rav choisit « masquer mon adresse », c'est
  l'adresse relais d'Apple qu'il faut mettre.
- Sans `FCM_SERVICE_ACCOUNT`, l'API fonctionne mais n'envoie aucune notification.
- Connexion Apple sur le web : Services ID `com.jewishsbh.web` (autre valeur : variable GitHub `APPLE_SERVICE_ID`),
  rattaché à l'App ID `com.jewishsbh.app`, avec dans ses « Website URLs » le domaine de l'app web de production
  et sa « Return URL » (`https://<domaine>/`). Le staging n'a pas de connexion Apple : son domaine n'a pas à y
  figurer. Les deux identifiants sont dans `APPLE_AUDIENCES` de l'API de production. Pas de fichier de
  vérification à poser sur le domaine.
- Les sauvegardes sont celles de D1 (Time Travel, 30 jours) : `wrangler d1 time-travel restore DB --env production`.
- Nom de domaine : pour l'instant l'adresse `workers.dev` du compte. Pour un domaine à soi, ajouter
  `"routes": [{ "pattern": "api.exemple.com", "custom_domain": true }]` à `env.production` (le domaine doit être
  sur le compte Cloudflare) et remplacer `PUBLIC_URL` dans le workflow.
- Revenir à la version précédente : tableau de bord Cloudflare, Worker `jewish-sbh-api`, **Deployments >
  Rollback** (les migrations D1, elles, ne reviennent pas en arrière).

## Dépannage

- **« Secret CLOUDFLARE_API_TOKEN absent »** dans un résumé : voir « Accès à donner ».
- **`Authentication error [code: 10000]`** au déploiement : il manque une permission au jeton (souvent D1).
- **Conflit sur `pnpm-lock.yaml`** en fusionnant `main` dans une branche : garder une des deux versions puis
  relancer `pnpm install`, qui répare le fichier.
- **E2E rouge en CI, vert en local** : télécharger l'artefact `rapport-e2e` et l'ouvrir avec
  `pnpm --filter @sbh/e2e exec playwright show-report <dossier>` ; la trace rejoue le test pas à pas.
- **E2E rouge sur le staging** : le rapport n'est pas gardé tant que le dépôt est public (il contient les
  adresses). Relancer en local : `E2E_WEB_URL=… E2E_API_URL=… pnpm --filter @sbh/e2e e2e:remote`, avec le jeton
  de service Access (voir « Staging »).
- **« Lecture de … impossible dans l'espace KV jewish-sbh-ci »** : le jeton d'API n'a pas la permission
  Workers KV Storage, ou l'espace KV a été supprimé (voir « Cloudflare Access »).
- **Le staging répond 403 `forbidden` sur `/api`** : le Worker n'a pas reçu ses réglages Access (déployé à la
  main sans `--var`), ou l'application Access a changé d'audience. Relancer le workflow Staging.
