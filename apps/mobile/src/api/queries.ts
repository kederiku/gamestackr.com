import type { components } from "@gamestackr/api-types";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { setTokens } from "@/auth/storage";
import { useAuthStore } from "@/auth/store";
import { STALE_TIMES } from "@/lib/staleTimes";
import { apiFetch } from "./client";

type User = components["schemas"]["User"];
type Game = components["schemas"]["Game"];
type Genre = components["schemas"]["Genre"];
type Franchise = components["schemas"]["Franchise"];
type Creator = components["schemas"]["Creator"];
type Playlist = components["schemas"]["Playlist"];
type PaginatedGames = components["schemas"]["PaginatedGameList"];
type PaginatedGenres = components["schemas"]["PaginatedGenreList"];
type PaginatedFranchises = components["schemas"]["PaginatedFranchiseList"];
type PaginatedPlaylists = components["schemas"]["PaginatedPlaylistList"];

interface TokenPair {
  access: string;
  refresh: string;
}

// ---------- Auth ----------

export function useMe() {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<User>("/api/me/"),
    enabled: status === "authenticated",
  });
}

interface LoginVariables {
  username: string;
  password: string;
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: async ({ username, password }: LoginVariables) => {
      const tokens = await apiFetch<TokenPair>("/api/auth/token/", {
        method: "POST",
        body: JSON.stringify({ username, password }),
        auth: false,
      });
      await setTokens(tokens.access, tokens.refresh);
      const user = await apiFetch<User>("/api/me/");
      await setSession(tokens.access, tokens.refresh, user);
      return { tokens, user };
    },
  });
}

// ---------- Catalogs ----------

/** Page la plus récente — utilisée pour la ligne "Récemment ajoutés" sur Home. */
export function useRecentGames() {
  return useQuery({
    queryKey: ["games", "recent"],
    queryFn: () => apiFetch<PaginatedGames>("/api/games/?ordering=-created_at"),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Jeux d'un genre — utilisé par les lignes Home. */
export function useGamesByGenre(slug: string | undefined) {
  return useQuery({
    queryKey: ["games", "by-genre", slug],
    queryFn: () =>
      apiFetch<PaginatedGames>(
        `/api/games/?genre=${encodeURIComponent(slug ?? "")}&ordering=-created_at`,
      ),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Jeux d'une franchise — utilisé par le carrousel "Plus de cette franchise" sur Detail. */
export function useGamesByFranchise(slug: string | undefined) {
  return useQuery({
    queryKey: ["games", "by-franchise", slug],
    queryFn: () =>
      apiFetch<PaginatedGames>(`/api/games/?franchise=${encodeURIComponent(slug ?? "")}`),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Liste complète des genres (paginated, mais 28 < 20 page size... fetch all). */
export function useGenres() {
  return useQuery({
    queryKey: ["genres", "all"],
    queryFn: async () => {
      const all: Genre[] = [];
      let url: string | null = "/api/genres/?ordering=name";
      while (url) {
        const page: PaginatedGenres = await apiFetch<PaginatedGenres>(url);
        all.push(...page.results);
        url = page.next ? extractRelativePath(page.next) : null;
      }
      return all;
    },
    staleTime: STALE_TIMES.catalog,
  });
}

/** Liste complète des franchises. */
export function useFranchises() {
  return useQuery({
    queryKey: ["franchises", "all"],
    queryFn: async () => {
      const all: Franchise[] = [];
      let url: string | null = "/api/franchises/?ordering=name";
      while (url) {
        const page: PaginatedFranchises = await apiFetch<PaginatedFranchises>(url);
        all.push(...page.results);
        url = page.next ? extractRelativePath(page.next) : null;
      }
      return all;
    },
    staleTime: STALE_TIMES.catalog,
  });
}

/** Détail d'un jeu par slug. */
export function useGame(slug: string | undefined) {
  return useQuery({
    queryKey: ["games", "detail", slug],
    queryFn: () => apiFetch<Game>(`/api/games/${encodeURIComponent(slug ?? "")}/`),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

// ---------- Streaming ----------

/** Playlists d'un jeu (par ID — convention métier). */
export function usePlaylistsByGame(gameId: number | undefined) {
  return useQuery({
    queryKey: ["playlists", "by-game", gameId],
    queryFn: () => apiFetch<PaginatedPlaylists>(`/api/playlists/?game=${gameId}`),
    enabled: Boolean(gameId),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Playlists d'un créateur (par ID). */
export function usePlaylistsByCreator(creatorId: number | undefined) {
  return useQuery({
    queryKey: ["playlists", "by-creator", creatorId],
    queryFn: () => apiFetch<PaginatedPlaylists>(`/api/playlists/?creator=${creatorId}`),
    enabled: Boolean(creatorId),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Détail d'un créateur par slug. */
export function useCreator(slug: string | undefined) {
  return useQuery({
    queryKey: ["creators", "detail", slug],
    queryFn: () => apiFetch<Creator>(`/api/creators/${encodeURIComponent(slug ?? "")}/`),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Détail d'une playlist par id (avec videos nested ordonnées par order). */
export function usePlaylist(id: number | undefined) {
  return useQuery({
    queryKey: ["playlists", "detail", id],
    queryFn: () => apiFetch<Playlist>(`/api/playlists/${id}/`),
    enabled: Boolean(id),
    staleTime: STALE_TIMES.catalog,
  });
}

interface InfiniteFilters {
  search?: string;
  genres?: string[];
  franchise?: string;
  ordering?: string;
}

/** Pagination infinie pour Browse. */
export function useGamesInfinite(filters: InfiniteFilters) {
  const queryString = buildQueryString(filters);

  return useInfiniteQuery({
    queryKey: ["games", "infinite", filters],
    queryFn: ({ pageParam = 1 }) => {
      const sep = queryString ? "&" : "";
      return apiFetch<PaginatedGames>(`/api/games/?page=${pageParam}${sep}${queryString}`);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => extractPageFromUrl(lastPage.next),
    staleTime: STALE_TIMES.catalog,
    placeholderData: keepPreviousData,
  });
}

// ---------- helpers ----------

function buildQueryString(filters: InfiniteFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.ordering) params.set("ordering", filters.ordering);
  if (filters.franchise) params.set("franchise", filters.franchise);
  if (filters.genres) {
    for (const slug of filters.genres) params.append("genre", slug);
  }
  return params.toString();
}

function extractPageFromUrl(url: string | null | undefined): number | null {
  if (!url) return null;
  const match = url.match(/[?&]page=(\d+)/);
  return match?.[1] ? Number.parseInt(match[1], 10) : null;
}

function extractRelativePath(url: string): string {
  // L'URL "next" peut être absolue (http://host/api/...) ; on extrait le path.
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
}
