import type { components } from "@gamestackr/api-types";

export type Game = components["schemas"]["Game"];
export type GameDetail = components["schemas"]["GameDetail"];
export type Genre = components["schemas"]["Genre"];
export type GenreDetail = components["schemas"]["GenreDetail"];
export type Franchise = components["schemas"]["Franchise"];
export type FranchiseDetail = components["schemas"]["FranchiseDetail"];
export type Tag = components["schemas"]["Tag"];
export type TagDetail = components["schemas"]["TagDetail"];
export type Creator = components["schemas"]["Creator"];
export type Playlist = components["schemas"]["Playlist"];
export type PlaylistRow = components["schemas"]["PlaylistRow"];
export type Video = components["schemas"]["Video"];
export type User = components["schemas"]["User"];
export type Asset = components["schemas"]["Asset"];
export type Company = components["schemas"]["Company"];
export type CompanyDetail = components["schemas"]["CompanyDetail"];
export type Platform = components["schemas"]["Platform"];
export type PlatformDetail = components["schemas"]["PlatformDetail"];
export type AgeRating = components["schemas"]["AgeRating"];
export type AgeRatingDetail = components["schemas"]["AgeRatingDetail"];
export type ContentDescriptor = components["schemas"]["ContentDescriptor"];
export type Country = components["schemas"]["Country"];
export type RegionGroup = components["schemas"]["RegionGroup"];
export type RegionGroupMini = components["schemas"]["RegionGroupMini"];
export type GameCompanyNested = components["schemas"]["GameCompanyNested"];
export type GameReleaseNested = components["schemas"]["GameReleaseNested"];
export type GameAgeRatingNested = components["schemas"]["GameAgeRatingNested"];
export type WatchSession = components["schemas"]["WatchSession"];
export type PaginatedWatchSessions = components["schemas"]["PaginatedWatchSessionList"];

export type PaginatedGames = components["schemas"]["PaginatedGameList"];
export type PaginatedGenres = components["schemas"]["PaginatedGenreList"];
export type PaginatedFranchises = components["schemas"]["PaginatedFranchiseList"];
export type PaginatedTags = components["schemas"]["PaginatedTagList"];
export type PaginatedPlaylists = components["schemas"]["PaginatedPlaylistList"];
export type PaginatedCompanies = components["schemas"]["PaginatedCompanyList"];
export type PaginatedPlatforms = components["schemas"]["PaginatedPlatformList"];
export type PaginatedAgeRatings = components["schemas"]["PaginatedAgeRatingList"];
export type PaginatedContentDescriptors = components["schemas"]["PaginatedContentDescriptorList"];
export type PaginatedCountries = components["schemas"]["PaginatedCountryList"];

/** Options minimales pour mutation via `ApiFetch`. Sous-ensemble strict de
 *  `RequestInit` partagé entre les implémentations web et mobile — chaque app
 *  étend localement son propre `FetchOptions` (cookies, timeout, retry, …)
 *  mais doit accepter ce shape minimal. */
export interface ApiFetchOptions {
  method?: string;
  body?: string | null;
  headers?: Record<string, string>;
}

/**
 * Signature du `apiFetch` injecté par chaque app pour la majorité des appels
 * (GET pour les lectures, POST/PATCH/DELETE pour quelques mutations user-scoped
 * comme `useUpsertWatchSession`).
 * Web : cookies + auto-refresh via /v1/auth/web/refresh/
 * Mobile : Bearer token + auto-refresh via /v1/auth/token/refresh/
 *
 * Les mutations d'auth (login/logout) restent côté app via l'`AuthAdapter`
 * car leurs options diffèrent par plateforme (credentials, headers, body).
 */
export type ApiFetch = <T = unknown>(path: string, options?: ApiFetchOptions) => Promise<T>;

export interface InfiniteFilters {
  search?: string;
  /** IDs de genres (résolus depuis les slugs côté front via useGenres()). */
  genres?: number[];
  /** ID de franchise (résolu depuis le slug côté front via useFranchises()). */
  franchise?: number;
  /** IDs de tags (résolus depuis les slugs côté front via useTags()). */
  tags?: number[];
  /** IDs de plateformes (PS5, Switch, etc.). */
  platforms?: number[];
  /** IDs de companies (developer ou publisher confondus). */
  companies?: number[];
  /**
   * Année de sortie (first_release_year). Filtre exact.
   * @deprecated Use `year_min` / `year_max` for range filtering instead.
   */
  year?: number;
  /** Borne basse de l'année de sortie (gte). */
  year_min?: number;
  /** Borne haute de l'année de sortie (lte). */
  year_max?: number;
  /** Catégorie : MAIN_GAME | DLC | EXPANSION | REMAKE. */
  category?: "MAIN_GAME" | "DLC" | "EXPANSION" | "REMAKE";
  /** Codes ISO de pays (PL, DE, ...). Multi-valeurs OR. Inclut aussi les releases mondiales. */
  countries?: string[];
  /** Macro-région (EUROPE, NORTH_AMERICA, ...). */
  macroRegion?: string;
  /** Filtrer uniquement les releases mondiales. */
  worldwide?: boolean;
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
