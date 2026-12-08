import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { LoginScreen } from "../features/auth/LoginScreen";
import { OnboardingScreen } from "../features/auth/OnboardingScreen";
import { AppShell } from "./layout/AppShell";
import { isPublicPath, PublicShell } from "./layout/PublicShell";
import { useSession } from "./session";
import { ErrorState } from "./ui/states";

function Splash() {
  const { t } = useTranslation();
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-lagon text-white">
      <p className="font-serif text-3xl">{t("app.name")}</p>
    </div>
  );
}

/**
 * Porte d'entrée : connexion, puis première ouverture, puis l'app.
 * Sans compte, seules les pages publiques (voir PublicShell) s'ouvrent.
 * L'adresse demandée (lien profond) est gardée : elle s'ouvre après la connexion.
 */
export function Gate() {
  const { status, me, meQuery } = useSession();
  const { pathname } = useLocation();
  if (status === "booting") return <Splash />;
  // Le contenu du site (infos, photos, calendrier) se lit sans compte.
  if (status === "signedOut") return isPublicPath(pathname) ? <PublicShell /> : <LoginScreen />;
  if (!me) {
    if (meQuery.isError) {
      return (
        <div className="mx-auto max-w-lg p-4 pt-16">
          <ErrorState error={meQuery.error} onRetry={() => void meQuery.refetch()} />
        </div>
      );
    }
    return <Splash />;
  }
  if (me.needsOnboarding) return <OnboardingScreen />;
  return <AppShell />;
}
