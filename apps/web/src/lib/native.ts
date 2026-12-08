/**
 * Pont vers les fonctions natives du téléphone.
 *
 * Le Lot F n'en dépend que par cette interface ; le Lot I la remplit depuis `src/native/`
 * avec `registerNative({ ... })` avant le premier rendu. Sur le web, les valeurs par défaut
 * ci-dessous s'appliquent (localStorage, pas de Sign in with Apple, partage du navigateur).
 */

export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface AppleCredential {
  identityToken: string;
  givenName?: string | null;
  familyName?: string | null;
}

export interface Position {
  lat: number;
  lng: number;
  accuracy?: number;
}

/** Retour haptique : `selection` (onglet, choix), `light` (toucher), `success` / `warning` (réponse envoyée, erreur). */
export type HapticKind = "selection" | "light" | "success" | "warning";

/** Barre de titre native : titre (affiché une fois le grand titre défilé), libellé du retour ou null. */
export interface TitleBarState {
  title: string;
  back: string | null;
  compact: boolean;
}

/** Barres natives de l'app iPhone (barre d'onglets, barre de titre), pilotées par la page. */
export interface NativeChrome {
  setTabs(state: { labels: string[]; selected: number; visible: boolean }): void;
  setTitleBar(state: TitleBarState & { visible: boolean }): void;
  /** Toucher d'un onglet natif ; renvoie la fonction de désabonnement. */
  onTab(cb: (index: number) => void): () => void;
  /** Toucher du bouton retour natif. */
  onBack(cb: () => void): () => void;
}

export interface NativeBridge {
  /** "ios", "android" ou "web". */
  platform: "ios" | "android" | "web";
  /** Stockage du jeton de session (Capacitor Preferences sur téléphone). */
  storage: KeyValueStore;
  /** Sign in with Apple. Absent : le bouton n'est pas affiché. */
  appleSignIn?: () => Promise<AppleCredential>;
  /** Position actuelle, envoyée à POST /me/location à chaque ouverture. Absent : rien n'est envoyé. */
  getPosition?: () => Promise<Position | null>;
  /** Appelé après chaque connexion ou ouverture avec une session (enregistrement des notifications). */
  onSignedIn?: () => Promise<void> | void;
  /** Appelé à la déconnexion, avant que le jeton soit oublié. */
  onSignedOut?: () => Promise<void> | void;
  /** Partage natif ; par défaut navigator.share ou lien WhatsApp. */
  share?: (data: { title?: string; text: string; url?: string }) => Promise<void>;
  /** Ouvre un lien externe (navigateur système). */
  openUrl?: (url: string) => void;
  /** Retour haptique (Taptic Engine sur iPhone). Absent sur le web : rien ne se passe. */
  haptic?: (kind: HapticKind) => void;
  /** Barres natives. Absent (web) : la page dessine les siennes. */
  chrome?: NativeChrome;
}

export const webStorage: KeyValueStore = {
  get: async (k) => localStorage.getItem(k),
  set: async (k, v) => localStorage.setItem(k, v),
  remove: async (k) => localStorage.removeItem(k),
};

let bridge: NativeBridge = { platform: "web", storage: webStorage };

/** Le Lot I appelle cette fonction pour brancher Capacitor. */
export function registerNative(partial: Partial<NativeBridge>) {
  bridge = { ...bridge, ...partial };
}

export function native(): NativeBridge {
  return bridge;
}

/** Ouvre un lien externe : navigateur système sur téléphone, nouvel onglet sur le web. */
export function openExternal(url: string) {
  if (bridge.openUrl) bridge.openUrl(url);
  else window.open(url, "_blank", "noopener");
}

/** Petite vibration du téléphone ; sans effet sur le web. Ex. : `haptic("success")` après une réponse « je viens ». */
export function haptic(kind: HapticKind) {
  bridge.haptic?.(kind);
}
