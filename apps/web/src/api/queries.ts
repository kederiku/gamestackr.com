import type { components } from "@gamestackr/api-types";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { STALE_TIMES } from "@/lib/staleTimes";
import { fetchCurrentUser, type LoginInput, loginRequest, logoutRequest } from "./auth";
import { apiFetch } from "./client";

type Game = components["schemas"]["Game"];
type Genre = components["schemas"]["Genre"];
type Franchise = components["schemas"]["Franchise"];
type Creator = components["schemas"]["Creator"];
type Playlist = components["schemas"]["Playlist"];
type PaginatedGames = components["schemas"]["PaginatedGameList"];
type PaginatedGenres = components["schemas"]["PaginatedGenreList"];
type PaginatedFranchises = components["schemas"]["PaginatedFranchiseList"];
type PaginatedPlaylists = components["schemas"]["PaginatedPlaylistList"];

// ---------- Auth ----------

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: STALE_TIMES.user,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => loginRequest(input),
    onSuccess: ({ user }) => {
      qc.setQueryData(["me"], user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: logoutRequest,
    onSuccess: () => {
      qc.clear();
    },
  });
}

// ---------- Catalogs ----------

export function useRecentGames() {
  return useQuery({
    queryKey: ["games", "recent"],
    queryFn: () => apiFetch<PaginatedGames>("/api/games/?ordering=-created_at"),
    staleTime: STALE_TIMES.catalog,
  });
}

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

export function useGamesByFranchise(slug: string | undefined) {
  return useQuery({
    queryKey: ["games", "by-franchise", slug],
    queryFn: () =>
      apiFetch<PaginatedGames>(`/api/games/?franchise=${encodeURIComponent(slug ?? "")}`),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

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

export function useGame(slug: string | undefined) {
  return useQuery({
    queryKey: ["games", "detail", slug],
    queryFn: () => apiFetch<Game>(`/api/games/${encodeURIComponent(slug ?? "")}/`),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

/** Précharge un jeu — utilisé au hover sur les cards Browse/Carousel pour transition instantanée. */
export function usePrefetchGame() {
  const queryClient = useQueryClient();
  return (slug: string | undefined) => {
    if (!slug) return;
    queryClient.prefetchQuery({
      queryKey: ["games", "detail", slug],
      queryFn: () => apiFetch<Game>(`/api/games/${encodeURIComponent(slug)}/`),
      staleTime: STALE_TIMES.catalog,
    });
  };
}

// ---------- Streaming ----------

export function usePlaylistsByGame(gameId: number | undefined) {
  return useQuery({
    queryKey: ["playlists", "by-game", gameId],
    queryFn: () => apiFetch<PaginatedPlaylists>(`/api/playlists/?game=${gameId}`),
    enabled: Boolean(gameId),
    staleTime: STALE_TIMES.catalog,
  });
}

export function usePlaylistsByCreator(creatorId: number | undefined) {
  return useQuery({
    queryKey: ["playlists", "by-creator", creatorId],
    queryFn: () => apiFetch<PaginatedPlaylists>(`/api/playlists/?creator=${creatorId}`),
    enabled: Boolean(creatorId),
    staleTime: STALE_TIMES.catalog,
  });
}

export function useCreator(slug: string | undefined) {
  return useQuery({
    queryKey: ["creators", "detail", slug],
    queryFn: () => apiFetch<Creator>(`/api/creators/${encodeURIComponent(slug ?? "")}/`),
    enabled: Boolean(slug),
    staleTime: STALE_TIMES.catalog,
  });
}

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
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
}
