import { spawnSync } from "node:child_process";
import {
  APP_VERSION,
  config,
  detectInstallMethod,
  fetchLatestVersion,
  isNewerVersion,
  type InstallMethod,
} from "@utils";
import { probeOwner } from "./client";
import type { UpdateCheckCache } from "@types";

export type UpdateCommandDeps = {
  currentVersion?: string;
  probe?: () => Promise<boolean>;
  fetchLatest?: () => Promise<string | null>;
  detectMethod?: () => InstallMethod;
  runInstaller?: (command: string, args: string[]) => number;
  writeCache?: (next: UpdateCheckCache) => void;
  now?: () => number;
};

const spawnInstaller = (command: string, args: string[]): number => {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
};

const EXTERNAL_LABELS: Record<"source" | "npx" | "homebrew" | "nix", string> = {
  source: "running from local source checkout",
  npx: "running via a temporary runner",
  homebrew: "managed by Homebrew",
  nix: "managed by Nix",
};

/**
 * Check npm for a newer release and upgrade via the detected JS package
 * manager. Refuses to self-mutate when an external manager owns the binary
 * or while a timer process is active.
 */
export const runUpdateCommand = async (
  asJson = false,
  deps: UpdateCommandDeps = {},
): Promise<number> => {
  const currentVersion = deps.currentVersion ?? APP_VERSION;
  const probe = deps.probe ?? probeOwner;
  const fetchLatest = deps.fetchLatest ?? (() => fetchLatestVersion());
  const detectMethod = deps.detectMethod ?? (() => detectInstallMethod());
  const runInstaller = deps.runInstaller ?? spawnInstaller;
  const writeCache =
    deps.writeCache ??
    ((next: UpdateCheckCache) => config.set("updateCheck", next));
  const now = deps.now ?? Date.now;

  if (!asJson && (await probe())) {
    console.error(
      'A pomodoro session is currently running. Stop it with "pomo stop" before updating.',
    );
    return 1;
  }

  if (!asJson) {
    console.log("Checking for updates...");
  }

  const latestVersion = await fetchLatest();
  if (!latestVersion) {
    if (asJson) {
      console.log(
        JSON.stringify(
          {
            currentVersion,
            latestVersion: null,
            updateAvailable: false,
            error: "Could not reach the npm registry.",
          },
          null,
          2,
        ),
      );
    } else {
      console.error(
        "Could not check for updates right now. Please try again later.",
      );
    }
    return 1;
  }

  const updateAvailable = isNewerVersion(latestVersion, currentVersion);
  const method = detectMethod();

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          currentVersion,
          latestVersion,
          updateAvailable,
          installMethod: method.kind,
          upgradeCommand: method.displayCommand,
        },
        null,
        2,
      ),
    );
    return 0;
  }

  writeCache({ lastCheckedAt: now(), latestVersion });

  if (!updateAvailable) {
    console.log(`pomo is already up to date (v${currentVersion}).`);
    return 0;
  }

  if (!("command" in method)) {
    console.log(
      `Update available: v${currentVersion} -> v${latestVersion} (${EXTERNAL_LABELS[method.kind]}).`,
    );
    console.log(`Run: ${method.displayCommand}`);
    return 0;
  }

  if (await probe()) {
    console.error(
      'A pomodoro session is currently running. Stop it with "pomo stop" before updating.',
    );
    return 1;
  }

  console.log(
    `Updating pomo-doro-tui (v${currentVersion} -> v${latestVersion}) via ${method.kind}...`,
  );

  const code = runInstaller(method.command, method.args);
  if (code !== 0) {
    console.error(
      `Update failed (exit ${code}). Try running manually: ${method.displayCommand}`,
    );
    return code;
  }

  console.log(`Updated pomo-doro-tui to v${latestVersion}.`);
  return 0;
};
