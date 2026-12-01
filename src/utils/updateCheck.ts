import fs from "node:fs";
import path from "node:path";
import { config } from "./config";
import { APP_VERSION, IS_TEST_MODE } from "./constants";
import type { UpdateCheckCache, UpdateInfo } from "@types";

export const PACKAGE_NAME = "pomo-doro-tui";
export const NPM_LATEST_URL = `https://registry.npmjs.org/${PACKAGE_NAME}/latest`;
export const UPDATE_CHECK_TTL_MS = 24 * 60 * 60 * 1000;
export const UPDATE_FETCH_TIMEOUT_MS = 2000;

type ParsedSemver = {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | undefined;
};

export type InstallMethod =
  | {
      kind: "npm" | "pnpm" | "yarn" | "bun";
      command: string;
      args: string[];
      displayCommand: string;
    }
  | {
      kind: "npx" | "homebrew" | "nix" | "source";
      displayCommand: string;
    };

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/;
const DIGITS_RE = /^\d+$/;

const comparePrerelease = (a: string, b: string): number => {
  const aParts = a.split(".");
  const bParts = b.split(".");
  const len = Math.min(aParts.length, bParts.length);

  for (let i = 0; i < len; i++) {
    const aSeg = aParts[i]!;
    const bSeg = bParts[i]!;
    if (aSeg === bSeg) continue;

    const aIsNum = DIGITS_RE.test(aSeg);
    const bIsNum = DIGITS_RE.test(bSeg);
    if (aIsNum && bIsNum) return Number(aSeg) - Number(bSeg);
    if (aIsNum !== bIsNum) return aIsNum ? -1 : 1;
    return aSeg < bSeg ? -1 : 1;
  }

  return aParts.length - bParts.length;
};

const FALSY_ENV_RE = /^(0|false|no|off)$/i;

const isTruthyEnv = (value: string | undefined): boolean => {
  if (!value) return false;
  const normalized = value.trim();
  return normalized !== "" && !FALSY_ENV_RE.test(normalized);
};

export const parseSemver = (raw: string): ParsedSemver | null => {
  const match = raw.trim().match(SEMVER_RE);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4],
  };
};

/**
 * Return true only when `latest` is a strictly newer version than `current`.
 * Prerelease candidates never trigger update prompts for stable installs.
 */
export const isNewerVersion = (latest: string, current: string): boolean => {
  const next = parseSemver(latest);
  const curr = parseSemver(current);
  if (!next || !curr) return false;
  if (next.prerelease !== undefined && curr.prerelease === undefined) {
    return false;
  }

  if (next.major !== curr.major) return next.major > curr.major;
  if (next.minor !== curr.minor) return next.minor > curr.minor;
  if (next.patch !== curr.patch) return next.patch > curr.patch;

  if (next.prerelease === undefined && curr.prerelease !== undefined) {
    return true;
  }
  if (next.prerelease !== undefined && curr.prerelease !== undefined) {
    return comparePrerelease(next.prerelease, curr.prerelease) > 0;
  }
  return false;
};

export const shouldCheckForUpdates = (
  env: NodeJS.ProcessEnv = process.env,
  isTestMode: boolean = IS_TEST_MODE,
): boolean => {
  if (isTestMode) return false;
  if (
    isTruthyEnv(env["NO_UPDATE_NOTIFIER"]) ||
    isTruthyEnv(env["POMO_NO_UPDATE_CHECK"]) ||
    isTruthyEnv(env["CI"])
  ) {
    return false;
  }
  return true;
};

export const isUpdateCacheStale = (
  cache: UpdateCheckCache | undefined,
  now: number = Date.now(),
): boolean => {
  if (!cache || typeof cache.lastCheckedAt !== "number") return true;
  if (!Number.isFinite(cache.lastCheckedAt)) return true;
  if (now < cache.lastCheckedAt) return true;
  return now - cache.lastCheckedAt >= UPDATE_CHECK_TTL_MS;
};

export const getCachedUpdate = (
  currentVersion: string = APP_VERSION,
  cache: UpdateCheckCache | undefined = config.get("updateCheck"),
): UpdateInfo | null => {
  if (!cache || typeof cache.latestVersion !== "string") return null;
  if (!isNewerVersion(cache.latestVersion, currentVersion)) return null;
  return {
    currentVersion,
    latestVersion: cache.latestVersion,
  };
};

const combineAbortSignals = (
  timeoutMs: number,
  callerSignal?: AbortSignal,
): AbortSignal => {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!callerSignal) return timeoutSignal;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([callerSignal, timeoutSignal]);
  }
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (callerSignal.aborted || timeoutSignal.aborted) {
    controller.abort();
  } else {
    callerSignal.addEventListener("abort", abort, { once: true });
    timeoutSignal.addEventListener("abort", abort, { once: true });
  }
  return controller.signal;
};

export const fetchLatestVersion = async (
  fetcher: typeof fetch = fetch,
  callerSignal?: AbortSignal,
): Promise<string | null> => {
  try {
    const response = await fetcher(NPM_LATEST_URL, {
      headers: { accept: "application/json" },
      signal: combineAbortSignals(UPDATE_FETCH_TIMEOUT_MS, callerSignal),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { version?: unknown };
    if (typeof payload.version !== "string") return null;
    const parsed = parseSemver(payload.version);
    if (!parsed) return null;
    return payload.version.trim().replace(/^v/, "");
  } catch {
    return null;
  }
};

export const refreshUpdateCache = async (
  options: {
    currentVersion?: string;
    cache?: UpdateCheckCache | undefined;
    now?: number;
    fetchLatest?: () => Promise<string | null>;
    writeCache?: (next: UpdateCheckCache) => void;
  } = {},
): Promise<UpdateInfo | null> => {
  const {
    currentVersion = APP_VERSION,
    now = Date.now(),
    fetchLatest = fetchLatestVersion,
    writeCache = (next: UpdateCheckCache) => config.set("updateCheck", next),
  } = options;
  const cache = "cache" in options ? options.cache : config.get("updateCheck");

  if (!isUpdateCacheStale(cache, now)) {
    return getCachedUpdate(currentVersion, cache);
  }

  const latestVersion = await fetchLatest();
  if (!latestVersion) {
    return getCachedUpdate(currentVersion, cache);
  }

  writeCache({ lastCheckedAt: now, latestVersion });
  return isNewerVersion(latestVersion, currentVersion)
    ? { currentVersion, latestVersion }
    : null;
};

const defaultRealpath = (target: string): string => {
  try {
    return fs.realpathSync(target);
  } catch {
    return target;
  }
};

const defaultIsSourceCheckout = (resolvedEntry: string): boolean => {
  const normalized = resolvedEntry.replace(/\\/g, "/");
  if (normalized.endsWith(".ts") || normalized.endsWith(".tsx")) {
    return true;
  }
  const packageRoot = path.resolve(path.dirname(resolvedEntry), "..");
  return fs.existsSync(path.join(packageRoot, "src", "cli.tsx"));
};

const HOMEBREW_CELLAR_RE = /\/Cellar\/(?:pomo-doro-tui|pomo)\//;

/**
 * Infer how the current `pomo` binary was installed so `pomo update` uses the
 * matching package manager instead of silently creating duplicate installs.
 */
export const detectInstallMethod = (
  entryPath: string | undefined = process.argv[1],
  env: NodeJS.ProcessEnv = process.env,
  resolvePath: (target: string) => string = defaultRealpath,
  isSourceCheckout: (
    resolvedEntry: string,
  ) => boolean = defaultIsSourceCheckout,
): InstallMethod => {
  const resolved = entryPath ? resolvePath(entryPath) : "";
  const normalized = resolved.replace(/\\/g, "/");
  const userAgent = env["npm_config_user_agent"] ?? "";

  if (normalized && isSourceCheckout(normalized)) {
    return {
      kind: "source",
      displayCommand: "git pull && npm install && npm run build",
    };
  }

  if (
    normalized.includes("/_npx/") ||
    normalized.includes("/pnpm-dlx/") ||
    normalized.includes("/bunx/") ||
    env["npm_command"] === "exec"
  ) {
    return {
      kind: "npx",
      displayCommand: `npx ${PACKAGE_NAME}@latest`,
    };
  }

  if (HOMEBREW_CELLAR_RE.test(normalized)) {
    return {
      kind: "homebrew",
      displayCommand: `brew upgrade ${PACKAGE_NAME}`,
    };
  }

  if (normalized.includes("/nix/store/")) {
    return {
      kind: "nix",
      displayCommand: `nix profile upgrade ${PACKAGE_NAME}`,
    };
  }

  const npmMethod: InstallMethod = {
    kind: "npm",
    command: "npm",
    args: ["install", "-g", `${PACKAGE_NAME}@latest`],
    displayCommand: `npm install -g ${PACKAGE_NAME}@latest`,
  };
  const bunMethod: InstallMethod = {
    kind: "bun",
    command: "bun",
    args: ["add", "-g", `${PACKAGE_NAME}@latest`],
    displayCommand: `bun add -g ${PACKAGE_NAME}@latest`,
  };
  const pnpmMethod: InstallMethod = {
    kind: "pnpm",
    command: "pnpm",
    args: ["add", "-g", `${PACKAGE_NAME}@latest`],
    displayCommand: `pnpm add -g ${PACKAGE_NAME}@latest`,
  };
  const yarnMethod: InstallMethod = {
    kind: "yarn",
    command: "yarn",
    args: ["global", "add", `${PACKAGE_NAME}@latest`],
    displayCommand: `yarn global add ${PACKAGE_NAME}@latest`,
  };

  const rawBunGlobalDir = env["BUN_INSTALL_GLOBAL_DIR"]?.trim();
  const normalizedBunDir = rawBunGlobalDir
    ? resolvePath(rawBunGlobalDir).replace(/\\/g, "/").replace(/\/+$/, "")
    : "";
  const bunGlobalPrefix =
    normalizedBunDir.length > 0 ? `${normalizedBunDir}/` : undefined;

  // Resolve manager ownership from the binary path before checking user-agent
  // metadata, so an inherited runner environment cannot override global installs.
  if (
    normalized.includes("/.bun/") ||
    (bunGlobalPrefix !== undefined && normalized.startsWith(bunGlobalPrefix))
  ) {
    return bunMethod;
  }
  if (
    normalized.includes("/pnpm/") ||
    normalized.includes("/.local/share/pnpm/")
  ) {
    return pnpmMethod;
  }
  if (normalized.includes("/.yarn/") || normalized.includes("/yarn/")) {
    return yarnMethod;
  }
  if (normalized.includes("/node_modules/")) return npmMethod;

  if (userAgent.startsWith("bun/")) return bunMethod;
  if (userAgent.startsWith("pnpm/")) return pnpmMethod;
  if (userAgent.startsWith("yarn/")) return yarnMethod;

  return npmMethod;
};
