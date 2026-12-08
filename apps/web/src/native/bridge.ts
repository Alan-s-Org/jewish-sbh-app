import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Geolocation } from "@capacitor/geolocation";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Preferences } from "@capacitor/preferences";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SignInWithApple } from "@capacitor-community/apple-sign-in";
import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import { api } from "../lib/api";
import type { HapticKind, KeyValueStore, NativeBridge } from "../lib/native";
import { nativeChrome } from "./chrome";

/** Identifiant de l'app, aussi « audience » des jetons Apple côté API (APPLE_AUDIENCES). */
export const APP_ID = "com.jewishsbh.app";

/** Jeton de session dans Preferences (UserDefaults) : iOS peut vider le localStorage d'une WebView. */
export const preferencesStorage: KeyValueStore = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: async (key, value) => Preferences.set({ key, value }),
  remove: async (key) => Preferences.remove({ key }),
};

/** Connexion Apple native : la feuille système, Face ID, sans fenêtre web. */
export async function nativeAppleSignIn() {
  try {
    const { response } = await SignInWithApple.authorize({
      clientId: APP_ID,
      redirectURI: "https://appleid.apple.com/auth/callback", // ignoré sur iOS, exigé par le plugin
      scopes: "name email",
    });
    return {
      identityToken: response.identityToken,
      givenName: response.givenName,
      familyName: response.familyName,
    };
  } catch (e) {
    // Feuille fermée par l'utilisateur (ASAuthorizationError 1001) : pas une erreur à afficher.
    if (/1001|cancel/i.test(String((e as Error)?.message ?? e))) {
      throw new DOMException("Connexion Apple annulée", "AbortError");
    }
    throw e;
  }
}

/**
 * Position pour « sur l'île ». On ne la demande qu'une fois la permission accordée ou demandable :
 * un refus n'est pas redemandé à chaque ouverture (iOS ne l'afficherait plus de toute façon).
 */
export async function nativePosition() {
  let perm = await Geolocation.checkPermissions();
  if (perm.location === "prompt" || perm.location === "prompt-with-rationale") {
    perm = await Geolocation.requestPermissions({ permissions: ["coarseLocation"] });
  }
  if (perm.location !== "granted" && perm.coarseLocation !== "granted") return null;
  const p = await Geolocation.getCurrentPosition({
    enableHighAccuracy: false,
    maximumAge: 10 * 60_000,
    timeout: 10_000,
  });
  return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
}

let pushToken: string | null = null;
let pushPlatform: "ios" | "android" = "ios";
let signedIn = false;

/** Envoie le jeton à l'API ; il n'est retenu qu'une fois enregistré, pour réessayer à la prochaine ouverture sinon. */
async function sendToken(token: string) {
  if (!token || token === pushToken) return;
  await api("devices.register", { body: { token, platform: pushPlatform } });
  pushToken = token;
}

/** Demande la permission (une fois), récupère le jeton FCM et l'envoie à l'API (POST /devices). */
export async function registerPush(platform: "ios" | "android") {
  pushPlatform = platform;
  signedIn = true;
  let perm = await FirebaseMessaging.checkPermissions();
  if (perm.receive === "prompt") perm = await FirebaseMessaging.requestPermissions();
  if (perm.receive !== "granted") return;
  try {
    const { token } = await FirebaseMessaging.getToken();
    await sendToken(token);
  } catch (e) {
    // Sans GoogleService-Info.plist (Firebase pas encore créé) ou API injoignable : pas de notifications
    // pour l'instant, nouvel essai à la prochaine ouverture.
    console.warn("[native] notifications indisponibles", e);
  }
}

/** Firebase remplace parfois le jeton pendant que l'app tourne : on enregistre le nouveau. */
export async function onTokenRefreshed(token: string) {
  if (!signedIn) return;
  await sendToken(token).catch((e) => console.warn("[native] nouveau jeton non enregistré", e));
}

export async function unregisterPush() {
  signedIn = false;
  const token = pushToken;
  pushToken = null;
  if (!token) return;
  await api("devices.unregister", { params: { token } }).catch(() => undefined);
  await FirebaseMessaging.deleteToken().catch(() => undefined);
}

const impacts: Record<HapticKind, () => Promise<void>> = {
  selection: () => Haptics.selectionChanged(),
  light: () => Haptics.impact({ style: ImpactStyle.Light }),
  success: () => Haptics.notification({ type: NotificationType.Success }),
  warning: () => Haptics.notification({ type: NotificationType.Warning }),
};

export function nativeBridge(platform: "ios" | "android"): Partial<NativeBridge> {
  return {
    platform,
    storage: preferencesStorage,
    appleSignIn: platform === "ios" ? nativeAppleSignIn : undefined,
    getPosition: nativePosition,
    onSignedIn: () => registerPush(platform),
    onSignedOut: unregisterPush,
    share: async ({ title, text, url }) => {
      await Share.share({ title, text, url, dialogTitle: title });
    },
    // Liens externes (dons, site, cartes) : Safari dans l'app, avec « OK » pour revenir.
    openUrl: (url) => {
      if (
        /^(tel|mailto|sms|maps|whatsapp):/.test(url) ||
        /^https:\/\/(wa\.me|maps\.apple\.com)\//.test(url)
      ) {
        window.location.href = url;
      } else {
        void Browser.open({ url, presentationStyle: "popover" });
      }
    },
    haptic: (kind) => {
      void impacts[kind]().catch(() => undefined);
    },
    // Vraies barres iOS (onglets, titre) ; sur Android, la page garde les siennes.
    chrome: platform === "ios" ? nativeChrome() : undefined,
  };
}

/** Ouvre un écran de l'app depuis l'extérieur (notification, lien), sans recharger la page. */
export function openInApp(path: string) {
  if (!path.startsWith("/")) return;
  window.history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Habillage natif : barre d'état, écran de lancement, liens profonds et touchers de notification. */
export async function startNativeShell(platform: "ios" | "android") {
  // html.native.ios : réglages d'affichage propres au téléphone (src/native/ios.css).
  document.documentElement.classList.add("native", platform);
  // Barre d'état : texte sombre sur fond clair, clair sur fond sombre, comme le réglage du téléphone.
  await StatusBar.setStyle({ style: Style.Default }).catch(() => undefined);

  // Toucher une notification : ouvrir l'appel, l'événement ou la demande.
  await FirebaseMessaging.addListener("notificationActionPerformed", ({ notification }) => {
    const data = (notification.data ?? {}) as Record<string, string>;
    const path = data.deeplink ?? linkFor(data);
    if (path) openInApp(path);
  }).catch(() => undefined);

  await FirebaseMessaging.addListener("tokenReceived", ({ token }) => {
    void onTokenRefreshed(token);
  }).catch(() => undefined);

  // Lien universel ou schéma d'URL vers un écran (à venir : https://<domaine>/calls/…).
  await App.addListener("appUrlOpen", ({ url }) => {
    try {
      const u = new URL(url);
      openInApp(`${u.pathname}${u.search}`);
    } catch {
      // adresse illisible : on reste où on est
    }
  });

  // L'écran de lancement reste jusqu'au premier rendu, pour éviter un flash blanc.
  requestAnimationFrame(() => {
    void SplashScreen.hide({ fadeOutDuration: 200 });
  });
}

/** Même règle que l'API (apps/api/src/notify/fcm.ts, deeplinkFor). */
export function linkFor(data: Record<string, string>): string | undefined {
  const path = { call: "calls", event: "events", request: "requests" }[data.kind ?? ""];
  return path && data.id ? `/${path}/${data.id}` : undefined;
}
