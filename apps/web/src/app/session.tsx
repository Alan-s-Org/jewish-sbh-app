import type { AuthResult, Me } from "@sbh/shared";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslation } from "react-i18next";
import { api, session } from "../lib/api";
import { native } from "../lib/native";
import { readOffline, removeOffline, writeOffline } from "../lib/offline";
import { queryKey, useApiQuery } from "./query";

/**
 * Session de l'app : jeton, membre connecté (`me.get`, clé ["me.get", null, null]),
 * langue, et appels au pont natif (position, notifications) à chaque ouverture.
 */

interface SessionValue {
  /** "booting" tant que le jeton n'est pas relu du stockage. */
  status: "booting" | "signedOut" | "signedIn";
  me: Me | undefined;
  meQuery: ReturnType<typeof useApiQuery<"me.get">>;
  signIn: (r: AuthResult) => Promise<void>;
  signOut: () => Promise<void>;
  /** Remplace le membre en cache après un PATCH /me (profil, première ouverture). */
  setMe: (me: Me) => void;
}

const ME_CACHE = "me";

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { i18n } = useTranslation();
  const [booted, setBooted] = useState(session.get() !== null);
  const token = useSyncExternalStore(session.subscribe, session.get, session.get);

  useEffect(() => {
    if (booted) return;
    void session.load().finally(() => setBooted(true));
  }, [booted]);

  // Le dernier profil reçu est gardé : sans réseau, l'app s'ouvre quand même (textes hors ligne).
  const meQuery = useApiQuery(
    "me.get",
    {},
    {
      enabled: token !== null,
      staleTime: 60_000,
      initialData: () => (session.get() ? readOffline<Me>(ME_CACHE) : undefined),
      initialDataUpdatedAt: 0,
    },
  );
  const me = token ? meQuery.data : undefined;

  useEffect(() => {
    if (token && meQuery.data) writeOffline(ME_CACHE, meQuery.data);
  }, [token, meQuery.data]);

  // Session fermée (déconnexion ou jeton expiré) : rien ne doit rester du membre précédent.
  useEffect(() => {
    if (token === null) {
      removeOffline(ME_CACHE);
      qc.removeQueries();
    }
  }, [token, qc]);

  // La langue du profil l'emporte sur celle du téléphone.
  useEffect(() => {
    if (me && i18n.language !== me.lang) void i18n.changeLanguage(me.lang);
  }, [me, i18n]);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  // À chaque ouverture avec une session : position (« sur l'île »), puis notifications (Lot I).
  const meId = me?.id;
  useEffect(() => {
    if (!meId) return;
    const bridge = native();
    void (async () => {
      try {
        const pos = await bridge.getPosition?.();
        if (pos) {
          const r = await api("me.location", { body: pos });
          qc.setQueryData<Me>(queryKey("me.get"), (old) => (old ? { ...old, ...r } : old));
        }
      } catch {
        // Position refusée ou réseau absent : l'app continue sans.
      }
      await Promise.resolve(bridge.onSignedIn?.()).catch(() => undefined);
    })();
  }, [meId, qc]);

  const setMe = useCallback((m: Me) => qc.setQueryData(queryKey("me.get"), m), [qc]);

  const signIn = useCallback(
    async (r: AuthResult) => {
      qc.removeQueries();
      qc.setQueryData(queryKey("me.get"), r.me);
      await session.set(r.token);
    },
    [qc],
  );

  const signOut = useCallback(async () => {
    await Promise.resolve(native().onSignedOut?.()).catch(() => undefined);
    await api("auth.logout").catch(() => undefined);
    await session.clear();
    qc.clear();
  }, [qc]);

  const status = !booted ? "booting" : token ? "signedIn" : "signedOut";
  return (
    <SessionContext.Provider value={{ status, me, meQuery, signIn, signOut, setMe }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const v = useContext(SessionContext);
  if (!v) throw new Error("useSession hors de SessionProvider");
  return v;
}

/** Le membre connecté. À utiliser dans les écrans de l'app (toujours défini derrière la porte de connexion). */
export function useMe(): Me {
  const { me } = useSession();
  if (!me) throw new Error("useMe sans membre connecté");
  return me;
}
