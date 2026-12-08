import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation } from "react-router";
import { haptic } from "../../lib/native";
import { EventsIcon, HomeIcon, MinyanIcon, MoreIcon, RequestsIcon } from "../ui/icons";

interface Tab {
  to: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Autres chemins qui allument l'onglet (liens profonds). */
  also?: string[];
}

export const TABS: Tab[] = [
  { to: "/", label: "nav.home", Icon: HomeIcon },
  { to: "/minyan", label: "nav.minyan", Icon: MinyanIcon, also: ["/calls"] },
  { to: "/events", label: "nav.events", Icon: EventsIcon },
  { to: "/requests", label: "nav.requests", Icon: RequestsIcon },
  { to: "/more", label: "nav.more", Icon: MoreIcon, also: ["/info", "/texts", "/profile", "/admin"] },
];

/** L'onglet qui correspond à l'adresse (liens profonds compris). */
export function isTabActive(tab: Tab, pathname: string) {
  return tab.to === "/"
    ? pathname === "/"
    : [tab.to, ...(tab.also ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function TabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const active = (tab: Tab) => isTabActive(tab, pathname);
  return (
    <nav
      aria-label={t("nav.label")}
      className="fixed inset-x-0 bottom-0 z-20 border-line border-t bg-card/80 pb-[max(env(safe-area-inset-bottom),6px)] backdrop-blur-xl backdrop-saturate-150"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
        {TABS.map((tab) => {
          const on = active(tab);
          return (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                aria-current={on ? "page" : undefined}
                onClick={() => !on && haptic("selection")}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg font-medium text-[10px] no-underline ${on ? "text-lagon-ink" : "text-mut"}`}
              >
                <tab.Icon className="size-6" />
                {t(tab.label)}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
