import { favoriteMigrationPayload } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { useMigrateLocalDataOnLogin } from "@/auth/useMigrateLocalDataOnLogin";
import { clearLocalFavorites, FAVORITES_STORAGE_KEY } from "./localFavorites";

export function useMigrateLocalFavoritesOnLogin(): void {
  const { mutate } = api.useBulkUpsertFavorites();
  useMigrateLocalDataOnLogin(
    FAVORITES_STORAGE_KEY,
    favoriteMigrationPayload,
    mutate,
    clearLocalFavorites,
  );
}
