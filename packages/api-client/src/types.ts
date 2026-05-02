import type { components } from "@gamestackr/api-types";

export type Game = components["schemas"]["Game"];
export type Genre = components["schemas"]["Genre"];
export type Franchise = components["schemas"]["Franchise"];
export type Tag = components["schemas"]["Tag"];
export type Creator = components["schemas"]["Creator"];
export type Playlist = components["schemas"]["Playlist"];
export type Video = components["schemas"]["Video"];
export type User = components["schemas"]["User"];
export type Asset = components["schemas"]["Asset"];

export type PaginatedGames = components["schemas"]["PaginatedGameList"];
export type PaginatedGenres = components["schemas"]["PaginatedGenreList"];
export type PaginatedFranchises = components["schemas"]["PaginatedFranchiseList"];
export type PaginatedTags = components["schemas"]["PaginatedTagList"];
export type PaginatedPlaylists = components["schemas"]["PaginatedPlaylistList"];

/**
 * Signature du `apiFetch` injecté par chaque app pour les lectures (GET).
 * Web : cookies + auto-refresh via /v1/auth/web/refresh/
 * Mobile : Bearer token + auto-refresh via /v1/auth/token/refresh/
 *
 * Les mutations (POST login/logout) restent côté app via l'`AuthAdapter` car
 * leurs options diffèrent par plateforme (credentials, headers, body).
 */
export type ApiFetch = <T = unknown>(path: string) => Promise<T>;

export interface InfiniteFilters {
  search?: string;
  /** IDs de genres (résolus depuis les slugs côté front via useGenres()). */
  genres?: number[];
  /** ID de franchise (résolu depuis le slug côté front via useFranchises()). */
  franchise?: number;
  /** IDs de tags (résolus depuis les slugs côté front via useTags()). */
  tags?: number[];
  ordering?: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface AuthAdapter {
  /** Récupère l'utilisateur courant (ou rejette si non authentifié). */
  fetchCurrentUser: () => Promise<User>;
  /** Connecte l'utilisateur et retourne `{ user }` une fois la session établie. */
  login: (input: LoginInput) => Promise<{ user: User }>;
  /** Déconnecte l'utilisateur (clear cookies / tokens). */
  logout: () => Promise<void>;
  /**
   * Hook optionnel qui retourne `false` quand `useMe` doit être désactivé
   * (mobile : tant que `status !== "authenticated"`). Web n'en a pas besoin :
   * les cookies sont envoyés automatiquement et un 401 est silencieux.
   */
  useIsAuthEnabled?: () => boolean;
}
