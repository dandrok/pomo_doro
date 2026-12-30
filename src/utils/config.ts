import path from "node:path";
import os from "node:os";
import Conf from "conf";
import type { ConfigSchema } from "@types";

const IS_TEST_MODE = process.env["NODE_ENV"] === "test";

let store: Conf<ConfigSchema> | undefined;

const getStore = (): Conf<ConfigSchema> => {
  if (!store) {
    store = new Conf<ConfigSchema>({
      projectName: IS_TEST_MODE ? "pomo-doro-test" : "pomo-doro",
      defaults: {
        pomodoroCount: 0,
        history: [],
        isMuted: false,
      },
    });
  }
  return store;
};

/**
 * Lazy proxy around `Conf` so importing `@utils` never touches the filesystem
 * until a caller actually reads or writes config state.
 */
export const config = new Proxy({} as Conf<ConfigSchema>, {
  get(_target, prop) {
    const target = getStore();
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

const getConfigDir = (): string => path.dirname(getStore().path);

/** Legacy one-line status for tmux / starship: "◈ 24:59". */
export const getStatusFile = (): string =>
  path.join(getConfigDir(), "current.txt");

/** Machine-readable session state, watched by the Omarchy bar widget. */
export const getStateFile = (): string =>
  path.join(getConfigDir(), "state.json");

/**
 * Control socket for whichever process currently owns the clock.
 *
 * Lives in XDG_RUNTIME_DIR (a per-user 0700 tmpfs) so a stale socket cannot
 * outlive the login session. When that is unset - over a bare SSH session, or
 * in a container - it falls back to a uid-scoped directory under the system
 * temp dir, which is world-writable and therefore not private by itself: the
 * uid in the name only avoids collisions, it grants nothing. `claimOwnership`
 * in src/core/server.ts is what makes the fallback safe, refusing to bind
 * unless the directory is owned by this user with no group or other access.
 */
export const socketPath = ((): string => {
  const name = IS_TEST_MODE ? "pomo-doro-test" : "pomo-doro";

  if (process.platform === "win32") {
    return `\\\\.\\pipe\\${name}`;
  }

  const runtime = process.env["XDG_RUNTIME_DIR"];
  const base =
    runtime && runtime !== ""
      ? path.join(runtime, name)
      : path.join(os.tmpdir(), `${name}-${process.getuid?.() ?? 0}`);

  return path.join(base, "control.sock");
})();
