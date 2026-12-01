import { describe, it, expect, vi, beforeEach } from "vitest";
import { config, getTodayDate } from "@utils";
import {
  runAddTaskCommand,
  runTodoCommand,
  runDoneTaskCommand,
  resolveTaskByIndex,
} from "./commands";

describe("CLI task commands", () => {
  beforeEach(() => {
    config.set("tasks", []);
    config.set("recentTags", []);
  });

  it("adds, lists, resolves, and completes tasks", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    expect(
      runAddTaskCommand({
        title: "Study chapter 4",
        tag: "Learning",
      }),
    ).toBe(0);

    const tasks = config.get("tasks") ?? [];
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.date).toBe(getTodayDate());
    expect(logSpy).toHaveBeenCalledWith("Added: [Learning] Study chapter 4");

    const resolved = resolveTaskByIndex(1);
    expect(resolved.id).toBe(tasks[0]?.id);

    expect(runTodoCommand()).toBe(0);
    expect(logSpy).toHaveBeenCalledWith("1. [ ] Study chapter 4 [Learning]");

    expect(runDoneTaskCommand(1)).toBe(0);
    const after = config.get("tasks") ?? [];
    expect(after[0]?.done).toBe(true);
    expect(logSpy).toHaveBeenCalledWith("Done: [✓] Study chapter 4 [Learning]");

    logSpy.mockRestore();
  });

  it("throws clear error when task index does not exist", () => {
    expect(() => resolveTaskByIndex(99)).toThrow(
      "Task #99 not found. Run 'pomo todo' to see your tasks.",
    );
  });
});
