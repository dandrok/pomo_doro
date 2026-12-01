import { describe, it, expect } from "vitest";
import type { Task } from "@types";
import {
  createTask,
  pruneStaleTasks,
  getActiveTasks,
  toggleTaskDone,
  setTaskDone,
  deleteTask,
  incrementTaskPomodoro,
  formatTaskProgress,
} from "./taskLogic";

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: "task-1",
  title: "Write tests",
  tag: "Coding",
  date: "2026-12-01",
  done: false,
  pomodorosCompleted: 0,
  createdAt: "2026-12-01T08:00:00Z",
  ...overrides,
});

describe("taskLogic", () => {
  it("creates a trimmed task with default tag", () => {
    const task = createTask(
      { title: "  Fix auth bug  " },
      "2026-12-01",
      "2026-12-01T09:00:00Z",
    );

    expect(task.id).toBeTruthy();
    expect(task.title).toBe("Fix auth bug");
    expect(task.tag).toBe("General");
    expect(task.date).toBe("2026-12-01");
    expect(task.done).toBe(false);
    expect(task.pomodorosCompleted).toBe(0);
  });

  it("throws when title is blank", () => {
    expect(() => createTask({ title: "   " })).toThrow(
      "Task title cannot be empty.",
    );
  });

  it("prunes prior-day completed tasks and expired unfinished tasks", () => {
    const today = "2026-12-10";
    const tasks = [
      makeTask({ id: "today-active", date: today, done: false }),
      makeTask({ id: "today-done", date: today, done: true }),
      makeTask({ id: "yesterday-open", date: "2026-12-09", done: false }),
      makeTask({ id: "yesterday-done", date: "2026-12-09", done: true }),
      makeTask({ id: "stale-open", date: "2026-12-01", done: false }),
    ];

    const pruned = pruneStaleTasks(tasks, today);
    expect(pruned.map((t) => t.id)).toEqual([
      "today-active",
      "today-done",
      "yesterday-open",
    ]);
    expect(getActiveTasks(pruned).map((t) => t.id)).toEqual([
      "today-active",
      "yesterday-open",
    ]);
  });

  it("toggles, deletes, increments, and formats task progress", () => {
    const tasks = [makeTask({ id: "1" }), makeTask({ id: "2" })];
    const done = toggleTaskDone(tasks, "1", "2026-12-01T10:00:00Z");
    expect(done[0]?.done).toBe(true);
    expect(done[0]?.completedAt).toBe("2026-12-01T10:00:00Z");

    const undone = setTaskDone(done, "1", false);
    expect(undone[0]?.done).toBe(false);
    expect(undone[0]?.completedAt).toBeUndefined();

    const incremented = incrementTaskPomodoro(undone, "1");
    expect(formatTaskProgress(incremented[0]!)).toBe("◈ 1");
    expect(formatTaskProgress(incremented[1]!)).toBe("");

    const deleted = deleteTask(incremented, "1");
    expect(deleted.map((t) => t.id)).toEqual(["2"]);
  });
});
