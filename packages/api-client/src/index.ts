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
  PaginatedTags,
  Playlist,
  Tag,
  User,
  Video,
} from "./types";
export { useDebounced } from "./useDebounced";
export {
  type GameReleaseSummary,
  type PlatformReleaseGroup,
  useGameReleaseSummary,
  useGroupedReleasesByPlatform,
} from "./useGroupedReleases";
export { getLoopSnapOffset, type TripleBuffer, useTripleBuffer } from "./useTripleBuffer";
export { countryFlagEmoji, extractRelativePath, hasSlug, requireSlug, useTabs } from "./utils";
