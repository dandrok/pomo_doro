import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";

const paths = vi.hoisted(() => {
  const dir = `${process.env["TMPDIR"] ?? "/tmp"}/pomo-session-cmds-${process.pid}`;
  return {
    dir,
    statusFile: `${dir}/current.txt`,
    stateFile: `${dir}/state.json`,
    socketPath: `${dir}/s.sock`,
  };
});

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
    path: `${paths.dir}/config.json`,
  },
  getStatusFile: () => paths.statusFile,
  getStateFile: () => paths.stateFile,
  socketPath: paths.socketPath,
}));

const { formatState, runControlCommand } = await import("./sessionCommands");
const { idleState } = await import("./state");

describe("sessionCommands", () => {
  beforeEach(() => {
    store.clear();
    try {
      fs.unlinkSync(paths.stateFile);
    } catch {
      // Nothing to clean.
    }
  });

  it("formats idle vs running/paused states cleanly", () => {
    const idle = idleState([
      {
        date: new Date().toISOString().split("T")[0]!,
        totalFocusSeconds: 120,
        completedPomodoros: 2,
      },
    ]);
    expect(formatState(idle)).toBe(
      "No session running.\nToday: 2 pomodoro(s) · 2m",
    );

    const paused = {
      ...idle,
      running: true,
      paused: true,
      mode: "work" as const,
      secondsRemaining: 90,
      progress: 0.5,
      pomodoroCount: 1,
      tag: "Coding",
    };
    expect(formatState(paused)).toContain("◈ Focus · Coding (paused)");
    expect(formatState(paused)).toContain(
      "01:30 · 50% · 1 completed this session",
    );
  });

  it("returns idle JSON for `status` when no owner is running, and fails for control verbs", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await runControlCommand("status", true)).toBe(0);
    const printed = JSON.parse(logSpy.mock.calls[0]?.[0] as string) as {
      running: boolean;
      owner: string;
    };
    expect(printed.running).toBe(false);
    expect(printed.owner).toBe("none");

    expect(await runControlCommand("pause")).toBe(1);
    expect(errSpy).toHaveBeenCalledWith(
      "No pomodoro is running. Start one with `pomo start`.",
    );

    logSpy.mockRestore();
    errSpy.mockRestore();
  });
});
