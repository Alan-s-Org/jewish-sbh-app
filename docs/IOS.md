# App iPhone (Lot I)

L'app iPhone est l'app web de `apps/web`, empaquetée par [Capacitor 9](https://capacitorjs.com) dans un projet
Xcode (`apps/web/ios/`). Les écrans restent en React (mêmes écrans sur iPhone, Android et navigateur) ; tout ce
qui touche au téléphone passe par des modules natifs, branchés dans `apps/web/src/native/`.

## Ce qui est natif, et pourquoi

| Fonction                         | Module                                       | Pourquoi natif                                                                            |
| -------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Connexion Apple                  | `@capacitor-community/apple-sign-in`         | Feuille système avec Face ID, sans fenêtre web. Exigé par Apple pour une app iPhone.      |
| Notifications                    | `@capacitor-firebase/messaging` (APNs → FCM) | Seul moyen de recevoir un appel au minyane app fermée. L'API envoie déjà par FCM (Lot C). |
| Position « sur l'île »           | `@capacitor/geolocation`                     | Fenêtre d'autorisation iOS, position approximative seulement.                             |
| Partage                          | `@capacitor/share`                           | Feuille de partage iOS (WhatsApp, Messages…).                                             |
| Liens externes                   | `@capacitor/browser`                         | Safari dans l'app (dons, site) ; `tel:`, `wa.me` ouvrent l'app concernée.                 |
| Retour haptique                  | `@capacitor/haptics`                         | Petite vibration au changement d'onglet et (Lots G/H) à l'envoi d'une réponse.            |
| Jeton de session                 | `@capacitor/preferences`                     | iOS peut vider le stockage d'une WebView ; Preferences (UserDefaults) reste.              |
| Barre d'état, lancement, clavier | `status-bar`, `splash-screen`, `keyboard`    | Couleurs clair/sombre, pas de flash blanc au démarrage.                                   |

Rendu « iOS » côté web (sur tous les supports, mais pensé pour l'iPhone) : barre d'onglets et barre de titre
translucides et floutées, grand titre qui se réduit en barre fine au défilement, zones sûres (encoche, barre
d'accueil). Sur iPhone seulement (`src/native/ios.css`) : police système SF Pro pour le texte, pas de loupe ni de
menu « Copier » sur les boutons, atténuation au toucher.

Barres natives sur iPhone (`ios/App/App/NativeChrome.swift`, piloté par `src/native/chrome.ts`) : vraie
`UITabBar` (symboles SF, effet verre d'iOS 26) et vraie `UINavigationBar` (retour, titre en petit une fois le grand
titre défilé). La page les tient à jour depuis `AppShell` (onglet actif) et `Screen` (titre, retour), et reçoit leurs
marges en `--chrome-top` / `--chrome-bottom`. Sur le web et Android, la page dessine ses propres barres.

Pas natif, volontairement : les écrans eux-mêmes (sinon chacun serait écrit deux fois, en Swift et en React).

## Construire l'app (sur un Mac)

Il faut Xcode 26 ou plus récent, Node 24 (le CLI Capacitor 9 l'exige) et pnpm.

```sh
pnpm install
cd apps/web
# Adresse de l'API pour l'app : staging pour les essais, production pour l'App Store.
echo "VITE_API_URL=https://<api>" > .env.ios.local
pnpm ios            # construit l'app web, copie dans ios/ et ouvre Xcode
```

Dans Xcode : cible **App** › Signing & Capabilities › Team = le compte Apple Developer d'Alan, puis ▶︎ sur un
simulateur ou un iPhone branché. Après chaque changement du code web : `pnpm ios:sync` puis ▶︎.

L'API accepte déjà l'origine de l'app (`capacitor://localhost` dans `CORS_ORIGINS`) et les jetons Apple de
`com.jewishsbh.app` (`APPLE_AUDIENCES`).

## Apple Developer (une fois)

1. Identifiers › App ID `com.jewishsbh.app` avec **Sign in with Apple** et **Push Notifications**.
2. Keys › nouvelle clé **Apple Push Notifications service (APNs)** : télécharger le `.p8` (une seule fois),
   noter Key ID et Team ID. Elle sert à Firebase (ci-dessous).

## Firebase (notifications)

Sans Firebase, l'app démarre et fonctionne, sans notifications.

1. Créer un projet Firebase, y ajouter une app iOS `com.jewishsbh.app`.
2. Télécharger `GoogleService-Info.plist` et le glisser dans Xcode, dans `App/App` (cocher la cible App).
   Il est ignoré par git (voir `.gitignore`) : chaque Mac qui construit l'app doit l'avoir.
3. Project settings › Cloud Messaging › APNs Authentication Key : envoyer le `.p8` avec Key ID et Team ID.
4. Project settings › Service accounts › Generate new private key : ce JSON va dans le secret GitHub
   `FCM_SERVICE_ACCOUNT` (et `FCM_SERVICE_ACCOUNT_STAGING`), voir `docs/CI.md`.

Au premier lancement connecté, l'app demande la permission, récupère le jeton FCM et l'envoie à `POST /devices`.
Toucher une notification ouvre l'appel, l'événement ou la demande (`data.kind` + `data.id`, ou `data.deeplink`).

## Fichiers

- `apps/web/capacitor.config.ts` : identifiant, nom, couleurs, réglages des modules.
- `apps/web/src/native/` : `index.ts` (branché par `main.tsx`), `bridge.ts` (le pont), `ios.css`.
- `apps/web/ios/App/App/` : `AppDelegate.swift` (Firebase, jeton APNs), `Info.plist` (textes d'autorisation,
  portrait seul, iPhone seul), `App.entitlements` (Sign in with Apple, notifications), icône et lancement dans
  `Assets.xcassets` (source : `apps/web/resources/icon.png`, provisoire).
- `ios/App/CapApp-SPM/Package.swift` est réécrit par `cap sync` : ne pas le modifier à la main.

## À faire ensuite

- Boutons « Je viens / Je ne viens pas » directement dans la notification (catégories `MINYAN_CALL` et `EVENT`,
  déjà envoyées par l'API).
- Liens universels (`https://<domaine>/calls/…` ouvre l'app) quand le domaine sera choisi.
- Textes d'autorisation traduits proprement (`InfoPlist.strings` fr/en) au lieu d'une phrase bilingue.
- Icône définitive.
