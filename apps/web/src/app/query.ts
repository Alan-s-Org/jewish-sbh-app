import type { RouteId, RouteResponse } from "@sbh/shared";
import {
  QueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { ApiFailure, type ApiOpts, api } from "../lib/api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) =>
        count < 2 && !(error instanceof ApiFailure && error.status >= 400 && error.status < 500),
    },
  },
});

/** Clé de cache d'une route : [id, params, query]. Invalider ["calls.list"] rafraîchit toutes ses variantes. */
export function queryKey<K extends RouteId>(id: K, opts: Pick<ApiOpts<K>, "params" | "query"> = {}) {
  return [id, opts.params ?? null, opts.query ?? null] as const;
}

/** Lecture typée : const calls = useApiQuery("calls.list"). */
export function useApiQuery<K extends RouteId>(
  id: K,
  opts: Pick<ApiOpts<K>, "params" | "query"> = {},
  options: Omit<UseQueryOptions<RouteResponse<K>, Error>, "queryKey" | "queryFn"> = {},
) {
  return useQuery<RouteResponse<K>, Error>({
    queryKey: queryKey(id, opts),
    queryFn: ({ signal }) => api(id, { ...opts, signal }),
    ...options,
  });
}

/** Écriture typée : const respond = useApiMutation("calls.respond"); respond.mutate({ params, body }). */
export function useApiMutation<K extends RouteId>(
  id: K,
  options: Omit<UseMutationOptions<RouteResponse<K>, Error, ApiOpts<K>>, "mutationFn"> = {},
) {
  return useMutation<RouteResponse<K>, Error, ApiOpts<K>>({
    mutationFn: (vars) => api(id, vars),
    ...options,
  });
}
