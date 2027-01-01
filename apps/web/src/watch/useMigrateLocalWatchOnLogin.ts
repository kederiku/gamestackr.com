import { watchMigrationPayload } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { useMigrateLocalDataOnLogin } from "@/auth/useMigrateLocalDataOnLogin";
import { STORAGE_KEYS } from "@/lib/storageKeys";

export function useMigrateLocalWatchOnLogin(): void {
  const { mutate } = api.useBulkUpsertWatchSessions();
  useMigrateLocalDataOnLogin(STORAGE_KEYS.continueWatching, watchMigrationPayload, mutate);
}
