import { STALE_TIMES } from "@gamestackr/constants";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type { LegalDoc, LegalDocKey } from "../types";
import type { ApiHooksDeps } from "./deps";

/**
 * Documents légaux (RGPD/LCEN) — récupérés depuis l'API, éditables en admin
 * Django. Les variables `{{ … }}` sont déjà substituées côté serveur.
 */
export function createLegalHooks({ fetcher }: ApiHooksDeps) {
  function useLegalDocument(key: LegalDocKey) {
    return useQuery({
      queryKey: queryKeys.legal(key),
      queryFn: () => fetcher<LegalDoc>(`/v1/legal/${key}/`),
      // Contenu quasi statique (édité rarement en admin) → cache long.
      staleTime: STALE_TIMES.catalog,
    });
  }

  return { useLegalDocument };
}
