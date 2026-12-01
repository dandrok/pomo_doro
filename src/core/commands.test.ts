import { describe, it, expect, vi, beforeEach } from "vitest";
import { getTodayDate } from "@utils";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
    path: "/tmp/pomo-commands-test/config.json",
  },
  configDir: "/tmp/pomo-commands-test",
  statusFile: "/tmp/pomo-commands-test/current.txt",
  stateFile: "/tmp/pomo-commands-test/state.json",
  socketPath: "/tmp/pomo-commands-test/s.sock",
}));

const {
  runAddTaskCommand,
  runTodoCommand,
  runDoneTaskCommand,
  resolveTaskByIndex,
} = await import("./commands");

describe("CLI task commands", () => {
  beforeEach(() => {
    store.clear();
  });

  it("adds, lists, resolves, and completes tasks", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    expect(
      runAddTaskCommand({
        title: "Study chapter 4",
        tag: "Learning",
      }),
    ).toBe(0);

    const tasks =
      (store.get("tasks") as Array<{
        id: string;
        date: string;
        done: boolean;
      }>) ?? [];
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.date).toBe(getTodayDate());
    expect(logSpy).toHaveBeenCalledWith("Added: [Learning] Study chapter 4");

    const resolved = resolveTaskByIndex(1);
    expect(resolved.id).toBe(tasks[0]?.id);

    expect(runTodoCommand()).toBe(0);
    expect(logSpy).toHaveBeenCalledWith("1. [ ] Study chapter 4 [Learning]");

    expect(runDoneTaskCommand(1)).toBe(0);
    const after = (store.get("tasks") as Array<{ done: boolean }>) ?? [];
    expect(after[0]?.done).toBe(true);
    expect(logSpy).toHaveBeenCalledWith("Done: [✓] Study chapter 4 [Learning]");

    logSpy.mockRestore();
  });

  it("throws clear error when task index does not exist", () => {
    expect(() => resolveTaskByIndex(99)).toThrow(
      "Task #99 not found. Run 'pomo todo' to see your tasks.",
    );
  });

  it("loads and resolves tasks only once in runDoneTaskCommand", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const getSpy = vi.spyOn(store, "get");

    runAddTaskCommand({ title: "Single snapshot task", tag: "Coding" });
    getSpy.mockClear();

    expect(runDoneTaskCommand(1)).toBe(0);
    expect(getSpy).toHaveBeenCalledTimes(1);

    getSpy.mockRestore();
    logSpy.mockRestore();
  });
});
