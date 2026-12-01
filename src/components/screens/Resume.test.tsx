// @vitest-environment node
import { stripVTControlCharacters } from "node:util";
import { renderToString } from "ink";
import { describe, it, expect, vi, beforeEach } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
    path: "/tmp/pomo-resume-test/config.json",
  },
  configDir: "/tmp/pomo-resume-test",
  statusFile: "/tmp/pomo-resume-test/current.txt",
  stateFile: "/tmp/pomo-resume-test/state.json",
  socketPath: "/tmp/pomo-resume-test/s.sock",
}));

vi.mock("../../hooks", async () => {
  const actual =
    await vi.importActual<typeof import("../../hooks")>("../../hooks");
  return {
    ...actual,
    usePomodoroSession: () => ({
      secondsRemaining: 1200,
      progress: 0.2,
      isPaused: false,
      mode: "work" as const,
      pomodoroCount: 0,
      tag: "Coding",
      description: "Test task",
      taskId: undefined,
      isMuted: false,
      isAutoTransition: true,
      togglePause: vi.fn(),
      skip: vi.fn(),
      restart: vi.fn(),
      toggleMute: vi.fn(),
      toggleAutoTransition: vi.fn(),
      switchTask: vi.fn(async () => true),
      todayStats: {
        date: "2026-12-01",
        totalFocusSeconds: 0,
        completedPomodoros: 0,
      },
      error: null,
    }),
  };
});

const { Router } = await import("./Router");

describe("Resume update notice", () => {
  beforeEach(() => {
    store.clear();
  });

  it("renders the update banner when resuming a saved session via Router", () => {
    store.set("activeSession", {
      timeOut: 1200,
      mode: "work",
      time: 25,
      focus: 25,
      shortBreak: 5,
      longBreak: 15,
      pomodoroCount: 0,
      tag: "Coding",
      description: "Test task",
    });

    const raw = renderToString(
      <Router
        screen="resume"
        setScreen={vi.fn()}
        pendingSessionConfig={null}
        onSessionSetupStart={vi.fn()}
        onSessionSetupCancel={vi.fn()}
        onStartTask={vi.fn()}
        startHandleSelect={vi.fn()}
        timeHandlerSelect={vi.fn()}
        updateInfo={{ currentVersion: "1.19.0", latestVersion: "1.20.0" }}
      />,
      { columns: 100 },
    );
    const plain = stripVTControlCharacters(raw);

    expect(plain).toContain("[update] v1.20.0 available · run pomo update");
  });
});
