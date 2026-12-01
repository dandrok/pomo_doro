import { describe, it, expect, vi, beforeEach } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("./config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  },
}));

const {
  UPDATE_CHECK_TTL_MS,
  detectInstallMethod,
  fetchLatestVersion,
  getCachedUpdate,
  isNewerVersion,
  isUpdateCacheStale,
  parseSemver,
  refreshUpdateCache,
  shouldCheckForUpdates,
} = await import("./updateCheck");

describe("updateCheck", () => {
  beforeEach(() => {
    store.clear();
  });
  describe("parseSemver and isNewerVersion", () => {
    it("parses valid semver strings with optional v prefix and metadata", () => {
      expect(parseSemver("1.19.0")).toEqual({
        major: 1,
        minor: 19,
        patch: 0,
        prerelease: undefined,
      });
      expect(parseSemver("v2.0.1-beta.1+build42")).toEqual({
        major: 2,
        minor: 0,
        patch: 1,
        prerelease: "beta.1",
      });
      expect(parseSemver("invalid")).toBeNull();
    });

    it("compares major, minor, patch, and prerelease correctly", () => {
      expect(isNewerVersion("1.20.0", "1.19.0")).toBe(true);
      expect(isNewerVersion("2.0.0", "1.99.99")).toBe(true);
      expect(isNewerVersion("1.19.1", "1.19.0")).toBe(true);
      expect(isNewerVersion("1.19.0", "1.19.0-rc.1")).toBe(true);
      expect(isNewerVersion("1.20.0-beta.2", "1.20.0-beta.1")).toBe(true);
      expect(isNewerVersion("1.20.0-alpha.beta", "1.20.0-alpha.1")).toBe(true);

      expect(isNewerVersion("1.19.0", "1.19.0")).toBe(false);
      expect(isNewerVersion("1.18.9", "1.19.0")).toBe(false);
      expect(isNewerVersion("2.0.0-alpha.1", "1.19.0")).toBe(false);
      expect(isNewerVersion("1.20.0-beta.1", "1.20.0-beta.2")).toBe(false);
      expect(isNewerVersion("invalid", "1.19.0")).toBe(false);
    });
  });

  describe("shouldCheckForUpdates", () => {
    it("skips checks in test mode, CI, or when opt-out env vars are set", () => {
      expect(shouldCheckForUpdates({}, true)).toBe(false);
      expect(shouldCheckForUpdates({ NO_UPDATE_NOTIFIER: "1" }, false)).toBe(
        false,
      );
      expect(shouldCheckForUpdates({ NO_UPDATE_NOTIFIER: "yes" }, false)).toBe(
        false,
      );
      expect(
        shouldCheckForUpdates({ POMO_NO_UPDATE_CHECK: "true" }, false),
      ).toBe(false);
      expect(shouldCheckForUpdates({ CI: "true" }, false)).toBe(false);
      expect(
        shouldCheckForUpdates({ NO_UPDATE_NOTIFIER: "false" }, false),
      ).toBe(true);
      expect(shouldCheckForUpdates({}, false)).toBe(true);
    });
  });

  describe("cache freshness and refresh", () => {
    it("evaluates staleness across missing, fresh, expired, and skewed clocks", () => {
      const now = 1_700_000_000_000;
      expect(isUpdateCacheStale(undefined, now)).toBe(true);
      expect(
        isUpdateCacheStale(
          { lastCheckedAt: now - 1000, latestVersion: "1.19.0" },
          now,
        ),
      ).toBe(false);
      expect(
        isUpdateCacheStale(
          {
            lastCheckedAt: now - UPDATE_CHECK_TTL_MS,
            latestVersion: "1.19.0",
          },
          now,
        ),
      ).toBe(true);
      expect(
        isUpdateCacheStale(
          { lastCheckedAt: now + 5000, latestVersion: "1.19.0" },
          now,
        ),
      ).toBe(true);
    });

    it("returns cached update only while currentVersion lags latestVersion", () => {
      expect(
        getCachedUpdate("1.19.0", {
          lastCheckedAt: 100,
          latestVersion: "1.20.0",
        }),
      ).toEqual({ currentVersion: "1.19.0", latestVersion: "1.20.0" });

      expect(
        getCachedUpdate("1.20.0", {
          lastCheckedAt: 100,
          latestVersion: "1.20.0",
        }),
      ).toBeNull();
    });

    it("skips network when cache is fresh and avoids overwriting cache on error", async () => {
      const now = 1_700_000_000_000;
      const fetchLatest = vi.fn<() => Promise<string | null>>();
      const writeCache = vi.fn();

      const fresh = await refreshUpdateCache({
        currentVersion: "1.19.0",
        cache: { lastCheckedAt: now - 5000, latestVersion: "1.20.0" },
        now,
        fetchLatest,
        writeCache,
      });

      expect(fresh).toEqual({
        currentVersion: "1.19.0",
        latestVersion: "1.20.0",
      });
      expect(fetchLatest).not.toHaveBeenCalled();

      fetchLatest.mockResolvedValueOnce(null);
      const offline = await refreshUpdateCache({
        currentVersion: "1.19.0",
        cache: undefined,
        now,
        fetchLatest,
        writeCache,
      });

      expect(offline).toBeNull();
      expect(fetchLatest).toHaveBeenCalledTimes(1);
      expect(writeCache).not.toHaveBeenCalled();

      fetchLatest.mockResolvedValueOnce("1.21.0");
      const updated = await refreshUpdateCache({
        currentVersion: "1.19.0",
        cache: undefined,
        now,
        fetchLatest,
        writeCache,
      });

      expect(updated).toEqual({
        currentVersion: "1.19.0",
        latestVersion: "1.21.0",
      });
      expect(fetchLatest).toHaveBeenCalledTimes(2);
      expect(writeCache).toHaveBeenCalledWith({
        lastCheckedAt: now,
        latestVersion: "1.21.0",
      });
    });
  });

  describe("fetchLatestVersion", () => {
    it("extracts valid versions and fails silently on network or HTTP errors", async () => {
      const okFetch = vi.fn(async () => ({
        ok: true,
        json: async () => ({ version: "v1.22.0" }),
      })) as unknown as typeof fetch;

      expect(await fetchLatestVersion(okFetch)).toBe("1.22.0");

      const badStatus = vi.fn(async () => ({
        ok: false,
        json: async () => ({ version: "1.22.0" }),
      })) as unknown as typeof fetch;

      expect(await fetchLatestVersion(badStatus)).toBeNull();

      const throwing = vi.fn(async () => {
        throw new Error("offline");
      }) as unknown as typeof fetch;

      expect(await fetchLatestVersion(throwing)).toBeNull();
    });
  });

  describe("detectInstallMethod", () => {
    const identity = (p: string) => p;
    const notCheckout = () => false;

    it("identifies JS package managers, temporary runners, and external managers", () => {
      expect(
        detectInstallMethod(
          "/usr/local/lib/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("npm");

      expect(
        detectInstallMethod(
          "/home/u/.local/share/pnpm/global/5/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("pnpm");

      expect(
        detectInstallMethod(
          "/home/u/.bun/install/global/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("bun");

      expect(
        detectInstallMethod(
          "/home/u/.npm/_npx/123/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("npx");

      expect(
        detectInstallMethod(
          "/opt/homebrew/Cellar/pomo-doro-tui/1.19.0/libexec/lib/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("homebrew");

      expect(
        detectInstallMethod(
          "/nix/store/abc-pomo-doro-tui/lib/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("nix");

      expect(
        detectInstallMethod(
          "/home/u/git/pomo_doro/src/cli.tsx",
          {},
          identity,
          () => true,
        ).kind,
      ).toBe("source");
    });

    it("does not treat npm installs under Homebrew prefixes as Homebrew", () => {
      expect(
        detectInstallMethod(
          "/opt/homebrew/lib/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("npm");

      expect(
        detectInstallMethod(
          "/home/linuxbrew/.linuxbrew/lib/node_modules/pomo-doro-tui/dist/cli.js",
          {},
          identity,
          notCheckout,
        ).kind,
      ).toBe("npm");
    });

    it("prefers installation path ownership over inherited npm_config_user_agent", () => {
      expect(
        detectInstallMethod(
          "/home/u/.local/share/pnpm/global/5/node_modules/pomo-doro-tui/dist/cli.js",
          { npm_config_user_agent: "bun/1.2.0" },
          identity,
          notCheckout,
        ).kind,
      ).toBe("pnpm");

      expect(
        detectInstallMethod(
          "/usr/local/lib/node_modules/pomo-doro-tui/dist/cli.js",
          { npm_config_user_agent: "pnpm/9.0.0" },
          identity,
          notCheckout,
        ).kind,
      ).toBe("npm");

      expect(
        detectInstallMethod(
          "",
          { npm_config_user_agent: "pnpm/9.0.0" },
          identity,
          notCheckout,
        ).kind,
      ).toBe("pnpm");
    });

    it("detects custom BUN_INSTALL_GLOBAL_DIR paths before the npm fallback", () => {
      expect(
        detectInstallMethod(
          "/custom/bun-global/node_modules/pomo-doro-tui/dist/cli.js",
          {
            BUN_INSTALL_GLOBAL_DIR: "/custom/bun-global",
            npm_config_user_agent: "npm/10.0.0",
          },
          identity,
          notCheckout,
        ).kind,
      ).toBe("bun");

      expect(
        detectInstallMethod(
          "/custom/bun-global-other/node_modules/pomo-doro-tui/dist/cli.js",
          { BUN_INSTALL_GLOBAL_DIR: "/custom/bun-global" },
          identity,
          notCheckout,
        ).kind,
      ).toBe("npm");
    });
  });
});
