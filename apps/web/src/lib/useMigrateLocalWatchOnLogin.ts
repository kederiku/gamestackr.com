import { watchMigrationPayload } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useMigrateLocalDataOnLogin } from "@/lib/useMigrateLocalDataOnLogin";

export function useMigrateLocalWatchOnLogin(): void {
  const { mutate } = api.useBulkUpsertWatchSessions();
  useMigrateLocalDataOnLogin(STORAGE_KEYS.continueWatching, watchMigrationPayload, mutate);
}
