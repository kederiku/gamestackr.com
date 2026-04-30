export { createApiHooks } from "./hooks";
export type {
  ApiFetch,
  Asset,
  AuthAdapter,
  Creator,
  Franchise,
  Game,
  Genre,
  InfiniteFilters,
  LoginInput,
  PaginatedFranchises,
  PaginatedGames,
  PaginatedGenres,
  PaginatedPlaylists,
  Playlist,
  User,
  Video,
} from "./types";
export { useDebounced } from "./useDebounced";
export {
  extractPageFromUrl,
  extractRelativePath,
  hasSlug,
  requireSlug,
} from "./utils";
