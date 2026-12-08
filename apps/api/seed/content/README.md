# Contenu de départ (Lot E)

Pages d'infos reprises de [jewishsbh.com](https://www.jewishsbh.com) et textes de prière, en FR et EN.
Toutes ont le statut `to_review` : le Rav les relit et les corrige dans l'espace admin.

- `info.mjs` : pages d'infos (qui sommes-nous, visiteurs, synagogue et cours, cacherout, mikvé, contact, dons).
- `texts.mjs` : textes de prière. Bougies, Kiddouch du vendredi, Havdala et Kaddish sont complets
  (hébreu, phonétique séfarade en graphie française, traduction). Kiddouch du samedi et Birkat Hamazone
  donnent la structure ; le texte complet est à ajouter par le Rav.
- `pages.sql` : généré, ne pas modifier à la main.

```sh
node apps/api/seed/content/build-sql.mjs        # après une modification de info.mjs ou texts.mjs
cd apps/api
npx wrangler d1 execute jewish-sbh --local  --file=seed/content/pages.sql   # base locale
npx wrangler d1 execute jewish-sbh --remote --file=seed/content/pages.sql   # production
```

Le chargement peut être relancé sans risque : une page déjà modifiée dans l'app (`updated_by` renseigné)
n'est jamais écrasée. Le test `packages/shared/test/calendar-content.test.ts` vérifie les pages contre le
contrat et que `pages.sql` est à jour.
