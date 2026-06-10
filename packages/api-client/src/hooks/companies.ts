import { STALE_TIMES } from "@gamestackr/constants";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type { Company, CompanyDetail, PaginatedGames } from "../types";
import { extractRelativePath, fetchAllPages } from "../utils";
import type { ApiHooksDeps } from "./deps";

/** Params optionnels pour driver le scroll infini par décennie + sort +
 *  recherche depuis la toolbar studio. Tous inclus dans la queryKey. */
interface CompanyRoleGamesParams {
  decade?: number;
  /** Whitelist backend : `-first_release_year`, `first_release_year`, `name`,
   *  `-name`. Toute autre valeur retombe sur le default. */
  ordering?: string;
  /** Recherche par nom (icontains). `?q=` côté serveur — `?search=` est
   *  intercepté par le SearchFilter du CompanyViewSet. */
  q?: string;
}

function buildRoleGamesUrl(
  slug: string | undefined,
  role: "developed-games" | "published-games",
  params: CompanyRoleGamesParams,
): string {
  const qs = new URLSearchParams();
  if (params.decade != null) qs.set("decade", String(params.decade));
  if (params.ordering) qs.set("ordering", params.ordering);
  if (params.q) qs.set("q", params.q);
  const query = qs.toString();
  return `/v1/companies/${encodeURIComponent(slug ?? "")}/${role}/${query ? `?${query}` : ""}`;
}

/** Hooks studios/éditeurs (Company) : listes, détail, jeux par rôle, décennies. */
export function createCompanyHooks({ fetcher }: ApiHooksDeps) {
  function useCompanies() {
    // Liste complète des studios/éditeurs (dev + publisher confondus). Volume
    // raisonnable (~100 entrées), staleTime catalog → 1 fetch puis tout en
    // cache. Permet le filtrage/recherche local côté UI.
    return useQuery({
      queryKey: queryKeys.companies.all(),
      queryFn: () => fetchAllPages<Company>(fetcher, "/v1/companies/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useStudios() {
    // Variante filtrée de `useCompanies()` : ne retourne que les Companies
    // ayant ≥1 jeu rattaché (filtre serveur via ?has_games=true). Sert la page
    // d'index `/studios`. Cache séparé pour ne pas marcher sur celui de
    // `useCompanies`.
    return useQuery({
      queryKey: queryKeys.companies.withGames(),
      queryFn: () => fetchAllPages<Company>(fetcher, "/v1/companies/?has_games=true&ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCompany(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.companies.detail(slug),
      queryFn: () => fetcher<CompanyDetail>(`/v1/companies/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Jeux développés par un studio — paginé pour scroll infini cohérent avec
   *  le pattern Playlists/Creator. 1ʳᵉ page via path complet (query string),
   *  suivantes via `next` cursor du serveur. */
  function useCompanyDevelopedGames(slug: string | undefined, params: CompanyRoleGamesParams = {}) {
    const { decade, ordering, q } = params;
    return useInfiniteQuery({
      queryKey: queryKeys.companies.developedGames(slug, decade, ordering, q),
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        const url = pageParam
          ? extractRelativePath(pageParam)
          : buildRoleGamesUrl(slug, "developed-games", params);
        return fetcher<PaginatedGames>(url);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  function useCompanyPublishedGames(slug: string | undefined, params: CompanyRoleGamesParams = {}) {
    const { decade, ordering, q } = params;
    return useInfiniteQuery({
      queryKey: queryKeys.companies.publishedGames(slug, decade, ordering, q),
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        const url = pageParam
          ? extractRelativePath(pageParam)
          : buildRoleGamesUrl(slug, "published-games", params);
        return fetcher<PaginatedGames>(url);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  /** Overview des décennies couvertes par un studio : [{decade, role, count}].
   *  Une seule query GROUP BY côté serveur — pas de fetch du contenu des jeux. */
  function useCompanyGamesDecades(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.companies.gamesDecades(slug),
      queryFn: () =>
        fetcher<Array<{ decade: number; role: string; count: number }>>(
          `/v1/companies/${encodeURIComponent(slug ?? "")}/games-decades/`,
        ),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  return {
    useCompanies,
    useStudios,
    useCompany,
    useCompanyDevelopedGames,
    useCompanyPublishedGames,
    useCompanyGamesDecades,
  };
}
