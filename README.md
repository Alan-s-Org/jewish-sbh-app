# App Chabad St Barth

App iPhone (puis Android) de la communauté Chabad de Saint-Barthélemy : appels au minyane, événements, demandes au Rav, horaires de Shabbat, infos pratiques.

## Documents de référence

- [Plan produit V1](https://claude.ai/artifact/YXZTtqH4fTT6MTvyDGBx5L) : fonctionnalités, données, API, notifications, risques.
- [Plan de code V1](https://claude.ai/artifact/KchEzAcyTHBXpo3qFhHPuE) : découpage en lots (0, A à I), conventions, critères d'acceptation.
- [Maquette cliquable](https://claude.ai/artifact/FNrrg82hRpRVH7Smhnfe3B) : copie dans `docs/maquette/index.html`.

Dans le dépôt : [docs/PLAN.md](docs/PLAN.md) (règles des lots, qui possède quels fichiers), [docs/CONTRACT.md](docs/CONTRACT.md) (toutes les routes de l'API) et [docs/CI.md](docs/CI.md) (CI, tests E2E, staging Cloudflare, aperçus par PR).

## Stack

Web app React + Vite emballée par Capacitor 9 ; API Cloudflare Workers (Hono) + D1 (Drizzle) + R2 ; notifications Firebase Cloud Messaging.

## Démarrer

Node 22 ou plus, pnpm 12 (`corepack enable`).

```sh
pnpm install
pnpm check                                   # types + lint + tests

# API locale (http://localhost:8787)
cp apps/api/.dev.vars.example apps/api/.dev.vars
pnpm --filter @sbh/api db:migrate:local
pnpm --filter @sbh/api db:seed:local          # Rav, 2 admins, 10 membres, appels et événements
pnpm --filter @sbh/api dev

# App web (http://localhost:5173)
pnpm --filter @sbh/web dev
```

Connexion de test : `POST /auth/dev {"name":"Rav"}` (ou le formulaire de l'app web), puis `Authorization: Bearer <token>`.

## Tests E2E et staging

```sh
pnpm --filter @sbh/e2e exec playwright install chromium   # une fois
pnpm e2e                                                   # app web + API + base D1 locales, dans Chromium
```

Chaque fusion dans `main` déploie le staging sur Cloudflare ; chaque PR y reçoit un aperçu. Détails et accès à donner : [docs/CI.md](docs/CI.md).
