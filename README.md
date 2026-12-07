# App Chabad St Barth

App iPhone (puis Android) de la communauté Chabad de Saint-Barthélemy : appels au minyane, événements, demandes au Rav, horaires de Shabbat, infos pratiques.

## Documents de référence

- [Plan produit V1](https://claude.ai/artifact/YXZTtqH4fTT6MTvyDGBx5L) : fonctionnalités, données, API, notifications, risques.
- [Plan de code V1](https://claude.ai/artifact/KchEzAcyTHBXpo3qFhHPuE) : découpage en lots (0, A à I), conventions, critères d'acceptation.
- [Maquette cliquable](https://claude.ai/artifact/FNrrg82hRpRVH7Smhnfe3B) : copie dans `docs/maquette/index.html`.

Le Lot 0 ajoute `docs/PLAN.md` et `docs/CONTRACT.md` dans le dépôt.

## Stack

Web app React + Vite emballée par Capacitor 9 ; API Cloudflare Workers (Hono) + D1 (Drizzle) + R2 ; notifications Firebase Cloud Messaging.
