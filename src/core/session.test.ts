import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";

const paths = vi.hoisted(() => {
  // Built as plain strings: vi.hoisted runs before any import, and both
  // writeState and claimOwnership create their own directory anyway.
  const dir = `${process.env["TMPDIR"] ?? "/tmp"}/pomo-session-${process.pid}`;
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
  configDir: paths.dir,
  getStatusFile: () => paths.statusFile,
  getStateFile: () => paths.stateFile,
  socketPath: paths.socketPath,
}));

// Real notifications would shell out to notify-send once per phase change.
vi.mock("../utils/notifications", () => ({
  notifyUser: vi.fn(),
  playSound: vi.fn(),
  sendNotification: vi.fn(),
}));

const { Session } = await import("./session");
const { readState } = await import("./state");

const readStatusFile = () => fs.readFileSync(paths.statusFile, "utf-8");

describe("Session", () => {
  beforeEach(() => {
    store.clear();
    store.set("history", []);
    // These tests share one directory, so a file left by the previous case
    // would let an assertion pass on stale state rather than on what this
    // test actually wrote.
    try {
      fs.unlinkSync(paths.statusFile);
    } catch {
      // Not there, which is the state we wanted.
    }
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-28T09:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const start = (overrides: Record<string, unknown> = {}) =>
    new Session({
      focus: 1,
      shortBreak: 1,
      longBreak: 2,
      tag: "Coding",
      owner: "headless",
      ...overrides,
    }).start();

  it("counts down and credits focus seconds to the tag", () => {
    const session = start();

    vi.advanceTimersByTime(3000);

    expect(session.secondsRemaining).toBe(57);
    // Focus seconds are published every tick and only reach config.json on the
    // 30s flush, which is the same trade the Ink app made.
    expect(readState()?.today.focusSeconds).toBe(3);

    session.stop();

    const history = store.get("history") as Array<{
      totalFocusSeconds: number;
      tags?: Record<string, { focusSeconds: number }>;
    }>;
    expect(history[0]?.totalFocusSeconds).toBe(3);
    expect(history[0]?.tags?.["Coding"]?.focusSeconds).toBe(3);
  });

  it("does not advance or accrue time while paused", () => {
    const session = start();

    vi.advanceTimersByTime(2000);
    session.pause();
    vi.advanceTimersByTime(10_000);

    expect(session.secondsRemaining).toBe(58);
    expect(readState()?.today.focusSeconds).toBe(2);

    session.stop();
  });

  it("skips from work to a short break without counting a pomodoro", () => {
    const session = start();

    vi.advanceTimersByTime(2000);
    session.skip();

    expect(session.mode).toBe("shortBreak");
    expect(session.pomodoroCount).toBe(0);

    session.stop();
  });

  it("counts a pomodoro and transitions when the focus phase completes", () => {
    const session = start();

    vi.advanceTimersByTime(60_000);

    expect(session.pomodoroCount).toBe(1);
    expect(session.mode).toBe("shortBreak");

    const history = store.get("history") as Array<{
      completedPomodoros: number;
      tags?: Record<string, { completedPomodoros: number }>;
    }>;
    expect(history[0]?.completedPomodoros).toBe(1);
    expect(history[0]?.tags?.["Coding"]?.completedPomodoros).toBe(1);

    session.stop();
  });

  it("takes a long break after the fourth pomodoro", () => {
    const session = start({ pomodoroCount: 3 });

    vi.advanceTimersByTime(60_000);

    expect(session.pomodoroCount).toBe(4);
    expect(session.mode).toBe("longBreak");

    session.stop();
  });

  it("starts the next phase paused when auto-transition is off", () => {
    store.set("autoTransition", false);
    const session = start();

    vi.advanceTimersByTime(60_000);

    expect(session.mode).toBe("shortBreak");
    expect(session.isPaused).toBe(true);

    session.stop();
  });

  it("restart returns the current phase to full duration", () => {
    const session = start();

    vi.advanceTimersByTime(5000);
    session.restart();

    expect(session.secondsRemaining).toBe(60);
    expect(session.mode).toBe("work");

    session.stop();
  });

  it("publishes state to disk for external readers", () => {
    const session = start({ description: "write the plugin" });

    vi.advanceTimersByTime(1000);

    const state = readState();
    expect(state).toMatchObject({
      version: 1,
      running: true,
      paused: false,
      mode: "work",
      secondsRemaining: 59,
      totalSeconds: 60,
      pomodoroCount: 0,
      focus: 1,
      shortBreak: 1,
      longBreak: 2,
      tag: "Coding",
      description: "write the plugin",
      owner: "headless",
    });
    expect(state?.progress).toBeCloseTo(1 / 60);
    expect(state?.history14).toHaveLength(14);
    expect(state?.history14.at(-1)?.date).toBe("2026-08-28");

    session.stop();
  });

  it("keeps writing the legacy status file for tmux and starship", () => {
    const session = start();

    vi.advanceTimersByTime(1000);
    // Written synchronously, so it is on disk the moment the tick returns.
    expect(readStatusFile()).toBe("◈ 00:59");

    session.stop();
  });

  it("blanks the published state on stop but keeps the session resumable", () => {
    const session = start();

    vi.advanceTimersByTime(2000);
    session.stop();

    expect(readState()).toMatchObject({ running: false, owner: "none" });
    // Stopping must not lose the time already earned.
    expect(readState()?.today.focusSeconds).toBe(2);
    // Nor where you got to: the Resume screen reads activeSession, and it is
    // the only way back into a session once the app has closed.
    expect(store.get("activeSession")).toMatchObject({
      timeOut: 58,
      mode: "work",
      tag: "Coding",
    });
  });

  it("keeps config writes off the per-tick path", () => {
    const session = start();
    const writes = vi.spyOn(store, "set");

    vi.advanceTimersByTime(5000);

    // conf re-serializes the whole file - history included - on every set, so
    // ticking must not touch it. state.json carries the per-second detail.
    expect(writes).not.toHaveBeenCalled();

    session.pause();
    expect(writes).toHaveBeenCalled();

    writes.mockRestore();
    session.stop();
  });

  it("falls back to a sane duration rather than spinning on a zero-length phase", () => {
    // Resume reads `focus` from config.json with `??`, which lets a stored 0
    // through. Before the guard, tick() found secondsRemaining already at 0 and
    // called handleTimeUp on every pass - a completed pomodoro every second.
    const session = start({ focus: 0, shortBreak: 0, longBreak: 0 });

    vi.advanceTimersByTime(5000);

    expect(session.secondsRemaining).toBeGreaterThan(0);
    expect(session.pomodoroCount).toBe(0);
    expect(session.mode).toBe("work");

    session.stop();
  });

  it("ignores a stored remaining time that is corrupt", () => {
    const session = start({ secondsRemaining: -5 });
    expect(session.secondsRemaining).toBe(60);
    session.stop();
  });

  it("removes the legacy status file on stop, and it stays removed", async () => {
    const session = start();
    vi.advanceTimersByTime(1000);
    expect(fs.existsSync(paths.statusFile)).toBe(true);

    session.stop();
    // A countdown left behind would have tmux and starship showing a timer
    // that stopped hours ago.
    expect(fs.existsSync(paths.statusFile)).toBe(false);

    // The write used to be fire-and-forget, so one started on the last tick
    // could resolve after the unlink and put the stale countdown straight
    // back. Let every pending job run and confirm nothing reappears.
    await vi.advanceTimersByTimeAsync(5000);
    await Promise.resolve();
    expect(fs.existsSync(paths.statusFile)).toBe(false);
  });

  it("does not hold the event loop open when the Ink app owns it", () => {
    // This one shipped: with the timers referenced, the process could not exit
    // after Ink unmounted, so the app hung on Exit still holding the socket -
    // and process.on("exit"), where ownership is released, never fired.
    const tui = start({ owner: "tui" });
    expect((tui as unknown as { ticker: NodeJS.Timeout }).ticker.hasRef()).toBe(
      false,
    );
    tui.stop();

    // The headless owner is the opposite: its timers are the only reason the
    // process exists, so unreferencing them would make `pomo start` exit at once.
    const headless = start({ owner: "headless" });
    expect(
      (headless as unknown as { ticker: NodeJS.Timeout }).ticker.hasRef(),
    ).toBe(true);
    headless.stop();
  });

  it("cannot be restarted after stopping", () => {
    const session = start();
    vi.advanceTimersByTime(2000);
    const earned = readState()?.today.focusSeconds;

    session.stop();
    session.start();
    vi.advanceTimersByTime(5000);

    // A restarted session would tick while snapshot() reported running: false
    // and current.txt stayed frozen - invisible everywhere, yet still adding
    // to the day's focus time.
    expect(readState()).toMatchObject({ running: false });
    expect(readState()?.today.focusSeconds).toBe(earned);
    expect(fs.existsSync(paths.statusFile)).toBe(false);
  });

  it("stops cleanly when called twice", () => {
    const session = start();
    session.stop();
    expect(() => session.stop()).not.toThrow();
  });

  it("increments linked task pomodoros on work completion and supports unlinking", () => {
    store.set("tasks", [
      {
        id: "t1",
        title: "First task",
        tag: "Coding",
        date: "2026-08-28",
        done: false,
        pomodorosCompleted: 0,
        createdAt: "2026-08-28T08:00:00Z",
      },
    ]);

    const session = start({ taskId: "t1", description: "First task" });
    vi.advanceTimersByTime(60_000);

    const tasks = store.get("tasks") as Array<{
      id: string;
      pomodorosCompleted: number;
    }>;
    expect(tasks[0]?.pomodorosCompleted).toBe(1);

    session.setTask({
      taskId: undefined,
      tag: "Coding",
      description: undefined,
    });
    expect(readState()?.taskId).toBeUndefined();
    expect(readState()?.description).toBeUndefined();

    session.stop();
  });

  it("stops crediting and unlinks a task once marked done", () => {
    store.set("tasks", [
      {
        id: "t1",
        title: "First task",
        tag: "Coding",
        date: "2026-08-28",
        done: true,
        pomodorosCompleted: 1,
        createdAt: "2026-08-28T08:00:00Z",
      },
    ]);

    const session = start({ taskId: "t1", description: "First task" });
    vi.advanceTimersByTime(60_000);

    const tasks = store.get("tasks") as Array<{
      id: string;
      pomodorosCompleted: number;
    }>;
    expect(tasks[0]?.pomodorosCompleted).toBe(1);
    expect(readState()?.taskId).toBeUndefined();
    expect(readState()?.description).toBeUndefined();

    session.stop();
  });

  it("unlinks taskId and description on transition when the linked task was deleted", () => {
    store.set("tasks", [
      {
        id: "t1",
        title: "Deleted task",
        tag: "Coding",
        date: "2026-08-28",
        done: false,
        pomodorosCompleted: 0,
        createdAt: "2026-08-28T08:00:00Z",
      },
    ]);

    const session = start({ taskId: "t1", description: "Deleted task" });
    store.set("tasks", []);
    vi.advanceTimersByTime(60_000);

    expect(session.snapshot().taskId).toBeUndefined();
    expect(session.snapshot().description).toBeUndefined();
    expect(readState()?.taskId).toBeUndefined();
    expect(readState()?.description).toBeUndefined();

    session.stop();
  });
});
