import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { TabBar } from "./TabBar";

/** Écran de l'app : contenu défilant au-dessus de la barre d'onglets. */
export function AppShell() {
  const { pathname } = useLocation();
  // Nouvel écran : on revient en haut.
  // biome-ignore lint/correctness/useExhaustiveDependencies: l'effet doit suivre le changement d'adresse.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)]">
      <main className="mx-auto w-full max-w-lg px-4 pt-4 pb-28">
        <Outlet />
      </main>
      <TabBar />
    </div>
  );
}
