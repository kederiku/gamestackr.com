import { favoriteMigrationPayload } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useMigrateLocalDataOnLogin } from "@/lib/useMigrateLocalDataOnLogin";

export function useMigrateLocalFavoritesOnLogin(): void {
  const { mutate } = api.useBulkUpsertFavorites();
  useMigrateLocalDataOnLogin(STORAGE_KEYS.favorites, favoriteMigrationPayload, mutate);
}
