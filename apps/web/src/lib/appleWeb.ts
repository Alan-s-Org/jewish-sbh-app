import type { AppleCredential } from "./native";

/**
 * Sign in with Apple sur le web (« Sign in with Apple JS »), en fenêtre pop-up.
 *
 * Actif seulement si l'app est construite avec VITE_APPLE_SERVICE_ID (Services ID déclaré dans le compte
 * Apple Developer). L'adresse de retour est l'origine de la page suivie de « / » : elle doit figurer dans
 * les « Return URLs » du Services ID. Le jeton obtenu est vérifié par l'API (POST /auth/apple), dont
 * APPLE_AUDIENCES doit contenir ce même Services ID.
 */

const SCRIPT_URL = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/fr_FR/appleid.auth.js";

interface AppleSignInResponse {
  authorization: { id_token: string; code?: string; state?: string };
  user?: { email?: string; name?: { firstName?: string; lastName?: string } };
}

export interface AppleIdAuth {
  init(config: {
    clientId: string;
    scope: string;
    redirectURI: string;
    usePopup: boolean;
    state?: string;
  }): void;
  signIn(): Promise<AppleSignInResponse>;
}

declare global {
  interface Window {
    AppleID?: { auth: AppleIdAuth };
  }
}

let loading: Promise<AppleIdAuth> | null = null;

function loadAppleScript(): Promise<AppleIdAuth> {
  if (window.AppleID) return Promise.resolve(window.AppleID.auth);
  loading ??= new Promise<AppleIdAuth>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_URL;
    s.async = true;
    s.onload = () => (window.AppleID ? resolve(window.AppleID.auth) : reject(new Error("AppleID absent")));
    s.onerror = () => {
      loading = null;
      reject(new Error("Script Apple introuvable"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Erreurs d'Apple qui veulent dire « l'utilisateur a fermé la fenêtre » : pas de message à afficher. */
const CANCELLED = new Set([
  "popup_closed_by_user",
  "user_cancelled_authorize",
  "user_trigger_new_signin_flow",
]);

/**
 * Fabrique la fonction `appleSignIn` du pont natif pour le web. `load` est remplaçable pour les tests.
 * Le script d'Apple est chargé tout de suite : au clic, `signIn()` ouvre la pop-up sans attendre le réseau,
 * sinon le navigateur peut la bloquer (elle doit suivre de près un geste de l'utilisateur).
 */
export function webAppleSignIn(
  serviceId: string,
  load: () => Promise<AppleIdAuth> = loadAppleScript,
): () => Promise<AppleCredential> {
  const prepare = () => {
    const p = load().then((auth) => {
      auth.init({
        clientId: serviceId,
        scope: "name email",
        redirectURI: `${window.location.origin}/`,
        usePopup: true,
      });
      return auth;
    });
    p.catch(() => {}); // l'erreur ressort au clic
    return p;
  };
  let ready: Promise<AppleIdAuth> | null = prepare();
  return async () => {
    ready ??= prepare();
    let res: AppleSignInResponse;
    try {
      res = await (await ready).signIn();
    } catch (e) {
      const code = (e as { error?: string })?.error;
      if (code && CANCELLED.has(code)) throw new DOMException("Fenêtre Apple fermée", "AbortError");
      ready = null;
      throw e instanceof Error ? e : new Error(`Sign in with Apple : ${code ?? "erreur"}`);
    }
    // Apple ne donne le nom qu'à la toute première connexion.
    return {
      identityToken: res.authorization.id_token,
      givenName: res.user?.name?.firstName ?? null,
      familyName: res.user?.name?.lastName ?? null,
    };
  };
}
