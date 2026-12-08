import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMe } from "./session";
import { Screen } from "./ui/kit";
import { EmptyState } from "./ui/states";

/** Réservé à l'équipe (Rav, admins, relais dans leurs dates). Le serveur vérifie aussi. */
export function RequireTeam({ children }: { children: ReactNode }) {
  const me = useMe();
  const { t } = useTranslation();
  if (!me.isTeam) {
    return (
      <Screen title={t("guard.title")}>
        <EmptyState title={t("guard.team")} />
      </Screen>
    );
  }
  return <>{children}</>;
}

/** Réservé au Rav. */
export function RequireRav({ children }: { children: ReactNode }) {
  const me = useMe();
  const { t } = useTranslation();
  if (me.role !== "rav") {
    return (
      <Screen title={t("guard.title")}>
        <EmptyState title={t("guard.rav")} />
      </Screen>
    );
  }
  return <>{children}</>;
}
