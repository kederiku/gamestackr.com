import { watchMigrationPayload } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { useMigrateLocalDataOnLogin } from "@/auth/useMigrateLocalDataOnLogin";
import { CONTINUE_WATCHING_STORAGE_KEY, clearLocalContinueWatching } from "./localContinueWatching";

export function useMigrateLocalWatchOnLogin(): void {
  const { mutate } = api.useBulkUpsertWatchSessions();
  useMigrateLocalDataOnLogin(
    CONTINUE_WATCHING_STORAGE_KEY,
    watchMigrationPayload,
    mutate,
    clearLocalContinueWatching,
  );
}
