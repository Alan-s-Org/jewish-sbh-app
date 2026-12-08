import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiFailure } from "../../lib/api";
import { Button, Card } from "./kit";

/** Les trois états obligatoires de chaque écran : chargement, vide, erreur. */

export function LoadingState({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label ?? t("common.loading")}</span>
      {[0, 1].map((i) => (
        <div key={i} aria-hidden="true" className="h-24 motion-safe:animate-pulse rounded-[18px] bg-card" />
      ))}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card className="text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm text-mut">{children}</div>}
    </Card>
  );
}

/** Message d'erreur traduit à partir du code d'erreur de l'API. */
export function useErrorMessage() {
  const { t } = useTranslation();
  return (error: unknown) => {
    if (error instanceof ApiFailure) {
      const key = `error.${error.code}`;
      return t(key, { defaultValue: t("error.generic") });
    }
    return t("error.generic");
  };
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const message = useErrorMessage();
  return (
    <Card className="text-center">
      <p role="alert" className="font-semibold">
        {message(error)}
      </p>
      {onRetry && (
        <Button className="mt-3" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </Card>
  );
}

/**
 * Affiche le bon état d'une requête TanStack Query.
 * <QueryState query={q} isEmpty={(d) => d.calls.length === 0} empty={<EmptyState …/>}>{(d) => …}</QueryState>
 */
export function QueryState<T>({
  query,
  isEmpty,
  empty,
  loading,
  children,
}: {
  query: UseQueryResult<T, Error>;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) {
    if (isEmpty?.(query.data)) return <>{empty}</>;
    return <>{children(query.data)}</>;
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <>{loading ?? <LoadingState />}</>;
}
