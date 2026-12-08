import type { CapacitorConfig } from "@capacitor/cli";

/**
 * App iPhone (Lot I) : l'app web de apps/web, empaquetée par Capacitor.
 * Mode d'emploi : docs/IOS.md.
 */
const config: CapacitorConfig = {
  appId: "com.jewishsbh.app",
  appName: "Chabad St Barth",
  webDir: "dist",
  ios: {
    // Le contenu passe sous la barre d'état ; l'app gère les marges avec env(safe-area-inset-*).
    contentInset: "never",
    // Couleur derrière la page quand on tire au-delà du haut ou du bas (clair / sombre suivi par la page).
    backgroundColor: "#f3f6f6",
    limitsNavigationsToAppBoundDomains: false,
  },
  // Évite un conflit de noms de paquets Swift avec Firebase (voir le README de @capacitor-firebase/messaging).
  experimental: {
    ios: { spm: { packageOptions: { "@capacitor-firebase/messaging": { symlink: true } } } },
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: false,
      backgroundColor: "#0f6e78",
      showSpinner: false,
    },
    Keyboard: {
      resize: "native",
      resizeOnFullScreen: true,
    },
    FirebaseMessaging: {
      presentationOptions: ["alert", "badge", "sound"],
    },
  },
};

export default config;
