# Charpente de l'app (Lot F)

Ce qu'un lot d'écrans (G, H) ou le lot natif (I) doit savoir pour se brancher **sans modifier les fichiers du Lot F**.

## Ajouter des écrans : `features/<nom>/module.tsx`

```tsx
import type { FeatureModule } from "../../app/features";
import { RequireTeam } from "../../app/guards";

export const module: FeatureModule = {
  routes: [
    { path: "minyan", element: <MinyanScreen /> },
    { path: "calls/:id", element: <CallScreen /> }, // lien profond
  ],
};
// Lot H : { path: "admin/*", element: <RequireTeam><AdminRoutes /></RequireTeam> }
```

Le routeur (`app/router.tsx`) découvre ces fichiers tout seul. Les routes sont relatives à la racine, sous la barre d'onglets
et derrière la connexion. Tant qu'un onglet n'a pas de module, une place « Bientôt disponible » s'affiche.

Onglets : `/` Accueil, `/minyan`, `/events`, `/requests`, `/more` (Infos, Textes, `/profile`, `/admin` si équipe).
`/calls/*` allume l'onglet Minyane ; `/info`, `/texts`, `/profile`, `/admin` allument Plus.

## Données

- `useApiQuery("calls.list")`, `useApiQuery("calls.get", { params: { id } })` : lecture typée par le contrat.
- `useApiMutation("calls.respond")` puis `mutate({ params: { id }, body: { answer: "yes" } })`.
- Clé de cache : `queryKey(id, { params, query })` = `[id, params, query]`. `invalidateQueries({ queryKey: ["calls.list"] })`
  rafraîchit toutes les variantes ; `setQueryData(queryKey("calls.get", { params: { id } }), call)` met à jour sans recharger.
- Membre connecté : `useMe()` ; après un `me.update`, `useSession().setMe(me)`. Déconnexion : `useSession().signOut()`.
- Erreurs : `ApiFailure` (`status`, `code`) ; `useErrorMessage()(error)` donne le message traduit.

## Composants (`app/ui/`)

`Screen` (titre, sous-titre, retour), `Card`, `Button` (`primary` corail, `lagon`, `secondary`, `ghost`), `LinkButton`,
`Pill`, `ListLink`, `DateBadge`, `Field`, `Checkbox`, `inputClass`, `Markdown`, icônes.
États obligatoires : `QueryState` (chargement, vide, erreur avec « Réessayer »), ou `LoadingState`, `EmptyState`, `ErrorState`.
Formats : `lib/format.ts` (`formatTime`, `formatDay`, `dateParts`, `pick` pour les textes bilingues), toujours au fuseau de St Barth.

## Faux serveur (MSW)

- `pnpm --filter @sbh/web dev` avec `VITE_MOCK=1` dans `apps/web/.env.local` : l'app tourne sans API.
  La connexion de test permet de choisir le rôle (membre, admin, Rav). « Se connecter avec Apple » crée un membre
  sans prénom, pour voir l'écran de première ouverture.
- `src/mocks/handlers.ts` : un résolveur par route du contrat, avec un état en mémoire (`src/mocks/db.ts`).
  Accès, paramètres, corps et réponses sont validés par les schémas zod du contrat.
- Tests : `test/setup.ts` démarre le faux serveur et remet la base à zéro entre deux tests.
  `test/render.tsx` donne `renderApp(path)` et `signInAs("david")` (membres d'exemple : `ids` dans `src/mocks/db.ts`).
  Surcharger une route : `server.use(http.get(\`${API_BASE}/calls\`, () => HttpResponse.json({ calls: [] })))`.

## Natif (Lot I)

Créer `src/native/index.ts` qui appelle `registerNative({ ... })` (`lib/native.ts`) à l'import : `main.tsx` le charge
avant de lire le jeton. Champs : `storage` (Preferences), `appleSignIn`, `getPosition` (envoyée à `POST /me/location`
à chaque ouverture), `onSignedIn` (notifications), `onSignedOut`, `share`, `openUrl`, `haptic`.

Fait (Lot I, voir `docs/IOS.md`). Pour les écrans G et H : `haptic("success")` (de `lib/native.ts`) après une réponse
envoyée (« je viens », « oui »), `haptic("warning")` sur une erreur ; sans effet sur le web.

Sur le web (navigateur, pas Capacitor), `appleSignIn` vient de `lib/appleWeb.ts` (Sign in with Apple JS, en pop-up)
quand l'app est construite avec `VITE_APPLE_SERVICE_ID` : `main.tsx` le branche si le pont natif n'en a pas fourni.
L'adresse de retour est `<origine de la page>/`, à déclarer dans les « Return URLs » du Services ID.

## Traductions

Préfixes du Lot F : `app.*`, `nav.*`, `common.*`, `error.*`, `guard.*`, `notFound.*`, `auth.*`, `onboarding.*`, `home.*`,
`more.*`, `info.*`, `texts.*`. Le test `test/lot-f-no-hardcoded-text.test.ts` refuse le texte en dur dans ces fichiers.
