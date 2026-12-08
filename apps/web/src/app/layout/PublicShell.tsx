import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation } from "react-router";

/** Pages lisibles sans compte : tout ce que le site jewishsbh.com montrait au public. */
const PUBLIC_ROOTS = ["/info", "/photos", "/calendar"];

export function isPublicPath(pathname: string) {
  return PUBLIC_ROOTS.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/** Cadre des pages publiques : le nom de l'app et un bouton pour se connecter, sans barre d'onglets. */
export function PublicShell() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: l'effet doit suivre le changement d'adresse.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)]">
      <header className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 pt-3">
        <Link to="/info" className="font-serif text-xl text-ink no-underline">
          {t("app.name")}
        </Link>
        <Link to="/" className="font-semibold text-lagon-ink">
          {t("public.signIn")}
        </Link>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 pt-4 pb-16">
        <Outlet />
      </main>
    </div>
  );
}
