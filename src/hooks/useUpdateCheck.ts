import { useEffect, useState } from "react";
import {
  APP_VERSION,
  config,
  fetchLatestVersion,
  getCachedUpdate,
  isUpdateCacheStale,
  refreshUpdateCache,
  shouldCheckForUpdates,
} from "@utils";
import type { UpdateInfo } from "@types";

/**
 * Resolve update availability from cached config immediately on mount, then
 * refresh asynchronously when the 24h TTL has expired.
 */
export const useUpdateCheck = (): UpdateInfo | null => {
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(() =>
    shouldCheckForUpdates() ? getCachedUpdate(APP_VERSION) : null,
  );

  useEffect(() => {
    if (!shouldCheckForUpdates()) return;
    if (!isUpdateCacheStale(config.get("updateCheck"))) return;

    const controller = new AbortController();
    let cancelled = false;

    void refreshUpdateCache({
      fetchLatest: () => fetchLatestVersion(fetch, controller.signal),
    })
      .then((next) => {
        if (!cancelled) {
          setUpdateInfo(next);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return updateInfo;
};
