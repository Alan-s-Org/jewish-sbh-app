import { useTranslation } from "react-i18next";
import { Link, useRouteError } from "react-router";
import { Screen } from "./ui/kit";
import { EmptyState } from "./ui/states";

export function NotFound() {
  const { t } = useTranslation();
  return (
    <Screen title={t("notFound.title")}>
      <EmptyState title={t("notFound.body")}>
        <Link to="/" className="font-semibold text-lagon-ink">
          {t("notFound.home")}
        </Link>
      </EmptyState>
    </Screen>
  );
}

/** Erreur inattendue pendant le rendu d'un écran. */
export function RouteError() {
  const { t } = useTranslation();
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="mx-auto max-w-lg p-4 pt-16">
      <EmptyState title={t("error.generic")}>
        <a href="/" className="font-semibold text-lagon-ink">
          {t("notFound.home")}
        </a>
      </EmptyState>
    </div>
  );
}
