import { useTranslation } from "react-i18next";
import { Screen } from "./ui/kit";
import { EmptyState } from "./ui/states";

/** Place réservée à un écran d'un autre lot pas encore livré. */
export function ComingSoon({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <Screen title={t(titleKey)}>
      <EmptyState title={t("common.comingSoon")} />
    </Screen>
  );
}
