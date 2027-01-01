import { favoriteMigrationPayload } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { useMigrateLocalDataOnLogin } from "@/auth/useMigrateLocalDataOnLogin";
import { STORAGE_KEYS } from "@/lib/storageKeys";

export function useMigrateLocalFavoritesOnLogin(): void {
  const { mutate } = api.useBulkUpsertFavorites();
  useMigrateLocalDataOnLogin(STORAGE_KEYS.favorites, favoriteMigrationPayload, mutate);
}
