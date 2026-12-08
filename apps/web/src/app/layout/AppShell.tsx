import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation, useNavigate } from "react-router";
import { native } from "../../lib/native";
import { isTabActive, TABS, TabBar } from "./TabBar";

/** Écran de l'app : contenu défilant au-dessus de la barre d'onglets. */
export function AppShell() {
  const { pathname } = useLocation();
  const chrome = native().chrome;
  // Nouvel écran : on revient en haut.
  // biome-ignore lint/correctness/useExhaustiveDependencies: l'effet doit suivre le changement d'adresse.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return chrome ? (
    // App iPhone : vraies barres iOS par-dessus la page (src/native/chrome.ts). En haut, seule la barre d'état
    // compte : la barre de titre, vide en haut de page, passe au-dessus (les écrans avec retour lui gardent sa place).
    <div className="min-h-dvh pt-[env(safe-area-inset-top)]">
      <StatusBarScrim />
      <NativeTabs />
      <main className="mx-auto w-full max-w-lg px-4 pt-4 pb-[calc(var(--chrome-bottom,83px)+1.5rem)]">
        <Outlet />
      </main>
    </div>
  ) : (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)]">
      <StatusBarScrim />
      <main className="mx-auto w-full max-w-lg px-4 pt-4 pb-28">
        <Outlet />
      </main>
      <TabBar />
    </div>
  );
}

/** Derrière la barre d'état (heure, batterie) : le contenu qui défile passe dessous, flouté. */
function StatusBarScrim() {
  return (
    <div
      aria-hidden
      className="fixed inset-x-0 top-0 z-20 h-[env(safe-area-inset-top)] bg-app/80 backdrop-blur-xl"
    />
  );
}

/** Tient la barre d'onglets native à jour (onglet actif, libellés) et suit ses touchers. */
function NativeTabs() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const chrome = native().chrome;

  // biome-ignore lint/correctness/useExhaustiveDependencies: libellés à refaire au changement de langue.
  useEffect(() => {
    if (!chrome) return;
    const labels = TABS.map((tab) => t(tab.label));
    chrome.setTabs({ labels, selected: TABS.findIndex((tab) => isTabActive(tab, pathname)), visible: true });
  }, [chrome, pathname, t, i18n.language]);

  useEffect(() => {
    if (!chrome) return;
    const stop = chrome.onTab((index) => {
      const tab = TABS[index];
      if (tab) navigate(tab.to);
    });
    // Barre de titre présente (transparente) sur tous les écrans de l'app ; tout disparaît à la déconnexion.
    chrome.setTitleBar({ title: "", back: null, compact: false, visible: true });
    return () => {
      stop();
      chrome.setTabs({ labels: [], selected: -1, visible: false });
      chrome.setTitleBar({ title: "", back: null, compact: false, visible: false });
    };
  }, [chrome, navigate]);

  return null;
}
