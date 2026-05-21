import type { components } from "@gamestackr/api-types";
import { STALE_TIMES } from "@gamestackr/constants";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import type {
  AgeRating,
  AgeRatingDetail,
  ApiFetch,
  AuthAdapter,
  Company,
  CompanyDetail,
  Country,
  Creator,
  Franchise,
  FranchiseDetail,
  Game,
  GameDetail,
  Genre,
  GenreDetail,
  InfiniteFilters,
  LoginInput,
  PaginatedGames,
  PaginatedPlaylists,
  Platform,
  PlatformDetail,
  Playlist,
  Tag,
  TagDetail,
} from "./types";
import { extractRelativePath, fetchAllPages } from "./utils";

export type GameYearRange = components["schemas"]["GameYearRange"];

interface CreateApiHooksOptions {
  fetcher: ApiFetch;
  auth: AuthAdapter;
}

/**
 * Crée le set de hooks React Query pour une app donnée. Le `fetcher` (apiFetch)
 * et l'`auth` adapter portent la stratégie spécifique à la plateforme :
 * - web : cookies httpOnly, refresh /v1/auth/web/refresh/
 * - mobile : Bearer token AsyncStorage, refresh /v1/auth/token/refresh/
 */
export function createApiHooks({ fetcher, auth }: CreateApiHooksOptions) {
  // ---------- Auth ----------

  function useMe() {
    const enabled = auth.useIsAuthEnabled?.() ?? true;
    return useQuery({
      queryKey: ["me"],
      queryFn: auth.fetchCurrentUser,
      retry: false,
      staleTime: STALE_TIMES.user,
      enabled,
    });
  }

  function useLogin() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: LoginInput) => auth.login(input),
      onSuccess: ({ user }) => {
        qc.setQueryData(["me"], user);
      },
    });
  }

  function useLogout() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: () => auth.logout(),
      onSuccess: async () => {
        // Annule les requêtes ["me"] en vol AVANT le clear : sinon une réponse
        // tardive pourrait re-hydrater le cache après qc.clear() et laisser
        // l'utilisateur visuellement authentifié.
        await qc.cancelQueries({ queryKey: ["me"] });
        qc.removeQueries({ queryKey: ["me"] });
        qc.clear();
      },
    });
  }

  // ---------- Catalogs ----------

  function useRecentGames() {
    return useQuery({
      queryKey: ["games", "recent"],
      queryFn: () => fetcher<PaginatedGames>("/v1/games/?ordering=-created_at"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByGenre(id: number | undefined) {
    return useQuery({
      queryKey: ["games", "by-genre", id],
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?genre=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByFranchise(id: number | undefined) {
    return useQuery({
      queryKey: ["games", "by-franchise", id],
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?franchise=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByTag(id: number | undefined) {
    return useQuery({
      queryKey: ["games", "by-tag", id],
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?tag=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByCompany(id: number | undefined) {
    return useQuery({
      queryKey: ["games", "by-company", id],
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?company=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByPlatform(id: number | undefined) {
    return useQuery({
      queryKey: ["games", "by-platform", id],
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?platform=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByAgeRating(id: number | undefined) {
    return useQuery({
      queryKey: ["games", "by-age-rating", id],
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?age_rating=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  // ---------- Taxonomies (detail) — pour les pages hub /genres/<slug> etc.
  // Le retrieve expose `description` + `games_count`, list reste minimaliste.

  function useGenre(slug: string | undefined) {
    return useQuery({
      queryKey: ["genres", "detail", slug],
      queryFn: () => fetcher<GenreDetail>(`/v1/genres/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useFranchise(slug: string | undefined) {
    return useQuery({
      queryKey: ["franchises", "detail", slug],
      queryFn: () => fetcher<FranchiseDetail>(`/v1/franchises/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useTag(slug: string | undefined) {
    return useQuery({
      queryKey: ["tags", "detail", slug],
      queryFn: () => fetcher<TagDetail>(`/v1/tags/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCompany(slug: string | undefined) {
    return useQuery({
      queryKey: ["companies", "detail", slug],
      queryFn: () => fetcher<CompanyDetail>(`/v1/companies/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Params optionnels pour driver le scroll infini par décennie +
   *  sort + recherche depuis la toolbar studio. Tous les params sont
   *  inclus dans la queryKey → un changement re-fetch proprement. */
  interface CompanyRoleGamesParams {
    decade?: number;
    /** Whitelist côté backend : `-first_release_year`, `first_release_year`,
     *  `name`, `-name`. Toute autre valeur retombe sur le default. */
    ordering?: string;
    /** Recherche par nom (icontains). `?q=` côté serveur — `?search=` est
     *  intercepté par le SearchFilter du CompanyViewSet. */
    q?: string;
  }

  function _buildRoleGamesUrl(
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

  /** Jeux développés par un studio — paginé pour scroll infini cohérent
   *  avec le pattern Playlists/Creator. La 1ʳᵉ page passe par le path
   *  complet (avec query string), les suivantes via `next` cursor du
   *  serveur (l'URL `next` conserve déjà les params). */
  function useCompanyDevelopedGames(
    slug: string | undefined,
    params: CompanyRoleGamesParams = {},
  ) {
    const { decade, ordering, q } = params;
    return useInfiniteQuery({
      queryKey: ["companies", "developed-games", slug, decade, ordering, q],
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        const url = pageParam
          ? extractRelativePath(pageParam)
          : _buildRoleGamesUrl(slug, "developed-games", params);
        return fetcher<PaginatedGames>(url);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  function useCompanyPublishedGames(
    slug: string | undefined,
    params: CompanyRoleGamesParams = {},
  ) {
    const { decade, ordering, q } = params;
    return useInfiniteQuery({
      queryKey: ["companies", "published-games", slug, decade, ordering, q],
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        const url = pageParam
          ? extractRelativePath(pageParam)
          : _buildRoleGamesUrl(slug, "published-games", params);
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
   *  Une seule query GROUP BY côté serveur — pas de fetch du contenu des
   *  jeux. Sert à driver le groupage UI (sections par décennie) et l'état
   *  "décennie courante ouverte par défaut" de la toolbar. */
  function useCompanyGamesDecades(slug: string | undefined) {
    return useQuery({
      queryKey: ["companies", "games-decades", slug],
      queryFn: () =>
        fetcher<Array<{ decade: number; role: string; count: number }>>(
          `/v1/companies/${encodeURIComponent(slug ?? "")}/games-decades/`,
        ),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlatform(slug: string | undefined) {
    return useQuery({
      queryKey: ["platforms", "detail", slug],
      queryFn: () => fetcher<PlatformDetail>(`/v1/platforms/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useAgeRatings() {
    // Liste complète des classifications PEGI/ESRB/USK/CERO. Volume très
    // raisonnable (~21 ratings), staleTime catalog → 1 fetch.
    return useQuery({
      queryKey: ["age-ratings", "all"],
      queryFn: () =>
        fetchAllPages<AgeRating>(fetcher, "/v1/age-ratings/?ordering=organization,code"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useAgeRating(slug: string | undefined) {
    return useQuery({
      queryKey: ["age-ratings", "detail", slug],
      queryFn: () => fetcher<AgeRatingDetail>(`/v1/age-ratings/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGenres() {
    return useQuery({
      queryKey: ["genres", "all"],
      queryFn: () => fetchAllPages<Genre>(fetcher, "/v1/genres/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useFranchises() {
    return useQuery({
      queryKey: ["franchises", "all"],
      queryFn: () => fetchAllPages<Franchise>(fetcher, "/v1/franchises/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useTags() {
    return useQuery({
      queryKey: ["tags", "all"],
      queryFn: () => fetchAllPages<Tag>(fetcher, "/v1/tags/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCountries() {
    // Liste des pays — très stable, on cache longtemps. Utilisé pour résoudre
    // les codes ISO (ex: ["DE", "AT"]) en objets Country avec drapeau et nom.
    return useQuery({
      queryKey: ["countries", "all"],
      queryFn: () => fetchAllPages<Country>(fetcher, "/v1/countries/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlatforms() {
    // Toutes les plateformes (PS5, Switch, etc.) pour la section Platform du
    // browse. Stable, page size large via TaxonomyPagination.
    return useQuery({
      queryKey: ["platforms", "all"],
      queryFn: () => fetchAllPages<Platform>(fetcher, "/v1/platforms/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGameYearRange() {
    // Bornes globales [min, max] de first_release_year. Cache long côté HTTP
    // (3600s) ; staleTime catalog évite les refetch redondants entre routes.
    return useQuery({
      queryKey: ["games", "year-range"],
      queryFn: () => fetcher<GameYearRange>("/v1/games/year-range/"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCompanies() {
    // Liste complète des studios/éditeurs (dev + publisher confondus). Volume
    // raisonnable (~100 entrées), staleTime catalog → 1 fetch puis tout en
    // cache. Permet le filtrage/recherche local côté UI (parité avec
    // useGenres / useTags).
    return useQuery({
      queryKey: ["companies", "all"],
      queryFn: () => fetchAllPages<Company>(fetcher, "/v1/companies/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useStudios() {
    // Variante filtrée de `useCompanies()` : ne retourne que les Companies
    // ayant ≥1 jeu rattaché (filtre serveur via ?has_games=true). Sert la
    // page d'index `/studios` qui ne doit pas exposer des entrées orphelines.
    // Cache séparé pour ne pas marcher sur celui de `useCompanies`.
    return useQuery({
      queryKey: ["companies", "with-games"],
      queryFn: () => fetchAllPages<Company>(fetcher, "/v1/companies/?has_games=true&ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGame(slug: string | undefined) {
    return useQuery({
      queryKey: ["games", "detail", slug],
      queryFn: () => fetcher<GameDetail>(`/v1/games/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePrefetchGame() {
    const queryClient = useQueryClient();
    return (slug: string | undefined) => {
      if (!slug) return;
      queryClient.prefetchQuery({
        queryKey: ["games", "detail", slug],
        queryFn: () => fetcher<GameDetail>(`/v1/games/${encodeURIComponent(slug)}/`),
        staleTime: STALE_TIMES.catalog,
      });
    };
  }

  // ---------- Streaming ----------

  function usePlaylistsByGame(gameId: number | undefined) {
    return useQuery({
      queryKey: ["playlists", "by-game", gameId],
      queryFn: () => fetcher<PaginatedPlaylists>(`/v1/playlists/?game=${gameId}`),
      enabled: Boolean(gameId),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlaylistsByCreator(creatorId: number | undefined) {
    return useQuery({
      queryKey: ["playlists", "by-creator", creatorId],
      queryFn: () => fetcher<PaginatedPlaylists>(`/v1/playlists/?creator=${creatorId}`),
      enabled: Boolean(creatorId),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Options de sort/filtre exposées au frontend pour la fiche créateur.
   *  Mappent sur les `ordering_fields` du PlaylistViewSet et le filterset
   *  `game=<id>`. Inclure dans la queryKey pour que React Query refetch
   *  proprement quand l'utilisateur change le sort/filtre. */
  interface PlaylistsByCreatorParams {
    ordering?: string;
    gameId?: number | null;
  }

  /** Version infinite pour les pages creator avec beaucoup de playlists.
   *  Suit la même stratégie que useGamesInfinite : la 1ère page est demandée
   *  via path query, les suivantes via `next` cursor du serveur. */
  function usePlaylistsByCreatorInfinite(
    creatorId: number | undefined,
    params: PlaylistsByCreatorParams = {},
  ) {
    const { ordering, gameId } = params;
    return useInfiniteQuery({
      queryKey: ["playlists", "by-creator", "infinite", creatorId, ordering, gameId],
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        if (pageParam) return fetcher<PaginatedPlaylists>(extractRelativePath(pageParam));
        const search = new URLSearchParams();
        if (creatorId !== undefined) search.set("creator", String(creatorId));
        if (gameId != null) search.set("game", String(gameId));
        if (ordering) search.set("ordering", ordering);
        return fetcher<PaginatedPlaylists>(`/v1/playlists/?${search.toString()}`);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      enabled: Boolean(creatorId),
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  /** Liste des jeux uniques couverts par le créateur — sert d'index pour
   *  l'autocomplete de filtrage de la fiche créateur. Endpoint plat (non
   *  paginé) côté API : tout l'index doit être servi en une fois. */
  function useCreatorGames(slug: string | undefined) {
    return useQuery({
      queryKey: ["creators", "games", slug],
      queryFn: () =>
        fetcher<Game[]>(`/v1/creators/${encodeURIComponent(slug ?? "")}/games/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCreator(slug: string | undefined) {
    return useQuery({
      queryKey: ["creators", "detail", slug],
      queryFn: () => fetcher<Creator>(`/v1/creators/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlaylist(id: number | undefined) {
    return useQuery({
      queryKey: ["playlists", "detail", id],
      queryFn: () => fetcher<Playlist>(`/v1/playlists/${id}/`),
      enabled: Boolean(id),
      staleTime: STALE_TIMES.catalog,
    });
  }

  // ---------- Browse (infinite) ----------

  function useGamesInfinite(filters: InfiniteFilters) {
    // `queryString` est la sérialisation canonique des filtres (mêmes filtres
    // → même string, ordre des clés déterministe via URLSearchParams). On
    // l'utilise comme queryKey plutôt que l'objet `filters` : clé lisible dans
    // les Devtools (`?genre=1&ordering=...` vs un objet imbriqué) et identité
    // de cache strictement fondée sur ce qui part dans l'URL.
    const queryString = buildQueryString(filters);
    return useInfiniteQuery({
      queryKey: ["games", "infinite", queryString],
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        // Cursor pagination : le serveur renvoie `next` avec le cursor encodé,
        // on suit cette URL telle quelle (et on retombe sur l'origin courant).
        const url = pageParam ? extractRelativePath(pageParam) : `/v1/games/?${queryString}`;
        return fetcher<PaginatedGames>(url);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  /** Données + handlers prêts à brancher sur `<Carousel>` pour les rows home.
   *
   * Wrapper autour de `useGamesInfinite` qui :
   * - aplatit les pages cursor en un seul tableau de `Game[]` mémoïsé,
   * - applique un cap optionnel (ex: 50 sur les Récents) qui coupe la
   *   pagination dès que la limite est atteinte (active alors le seamless loop).
   *
   * Les deux apps (web, mobile) consomment ce hook avec le même contrat. */
  function useHomeRowQuery(filters: InfiniteFilters, options?: { cap?: number }) {
    const query = useGamesInfinite(filters);
    const cap = options?.cap;

    const games = useMemo(() => {
      const flat = query.data?.pages.flatMap((p) => p.results) ?? [];
      return cap !== undefined ? flat.slice(0, cap) : flat;
    }, [query.data, cap]);

    const totalLoaded = query.data?.pages.reduce((n, p) => n + p.results.length, 0) ?? 0;
    const capReached = cap !== undefined && totalLoaded >= cap;

    return {
      games,
      isLoading: query.isLoading,
      onLoadMore: capReached ? undefined : query.fetchNextPage,
      hasNextPage: !capReached && query.hasNextPage,
      isFetchingNextPage: query.isFetchingNextPage,
    };
  }

  return {
    useMe,
    useLogin,
    useLogout,
    useRecentGames,
    useGamesByGenre,
    useGamesByFranchise,
    useGamesByTag,
    useGamesByCompany,
    useGamesByPlatform,
    useGamesByAgeRating,
    useGenres,
    useGenre,
    useFranchises,
    useFranchise,
    useTags,
    useTag,
    useCountries,
    usePlatforms,
    usePlatform,
    useAgeRatings,
    useAgeRating,
    useGameYearRange,
    useCompanies,
    useStudios,
    useCompany,
    useGame,
    usePrefetchGame,
    useCompanyDevelopedGames,
    useCompanyPublishedGames,
    useCompanyGamesDecades,
    usePlaylistsByGame,
    usePlaylistsByCreator,
    usePlaylistsByCreatorInfinite,
    useCreatorGames,
    useCreator,
    usePlaylist,
    useGamesInfinite,
    useHomeRowQuery,
  };
}

function buildQueryString(filters: InfiniteFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.ordering) params.set("ordering", filters.ordering);
  if (filters.franchise !== undefined) params.set("franchise", String(filters.franchise));
  // @deprecated `year` — gardé pour la rétro-compat des callers existants ;
  // les nouveaux callers doivent utiliser year_min / year_max.
  if (filters.year !== undefined) params.set("year", String(filters.year));
  if (filters.year_min !== undefined) params.set("year_min", String(filters.year_min));
  if (filters.year_max !== undefined) params.set("year_max", String(filters.year_max));
  if (filters.category) params.set("category", filters.category);
  if (filters.macroRegion) params.set("macro_region", filters.macroRegion);
  if (filters.worldwide !== undefined) params.set("worldwide", String(filters.worldwide));
  if (filters.genres) {
    for (const id of filters.genres) params.append("genre", String(id));
  }
  if (filters.tags) {
    for (const id of filters.tags) params.append("tag", String(id));
  }
  if (filters.platforms) {
    for (const id of filters.platforms) params.append("platform", String(id));
  }
  if (filters.companies) {
    for (const id of filters.companies) params.append("company", String(id));
  }
  if (filters.countries) {
    for (const code of filters.countries) params.append("country", code);
  }
  return params.toString();
}
