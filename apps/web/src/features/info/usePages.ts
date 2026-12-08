import type { PageKind, PageList } from "@sbh/shared";
import { useQuery } from "@tanstack/react-query";
import { queryKey } from "../../app/query";
import { api } from "../../lib/api";
import { readOffline, withOffline } from "../../lib/offline";

/**
 * Pages d'infos ou textes de prière, lisibles hors ligne :
 * la dernière liste reçue est gardée dans le navigateur et affichée sans réseau.
 */
export function usePages(kind: PageKind) {
  const key = `pages.${kind}`;
  return useQuery<PageList, Error>({
    queryKey: queryKey("pages.list", { query: { kind } }),
    queryFn: ({ signal }) => withOffline(key, () => api("pages.list", { query: { kind }, signal })),
    initialData: () => readOffline<PageList>(key),
    // Données du cache local considérées comme anciennes : on rafraîchit dès que possible.
    initialDataUpdatedAt: 0,
    networkMode: "offlineFirst",
  });
}
