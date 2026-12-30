// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Task } from "@types";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  },
}));

const { useTimerScreen } = await import("./useTimerScreen");

const sampleTask: Task = {
  id: "task-1",
  title: "Refactor helpers",
  tag: "Coding",
  date: "2026-12-30",
  done: false,
  pomodorosCompleted: 1,
  createdAt: "2026-12-30T10:00:00Z",
};

describe("useTimerScreen", () => {
  beforeEach(() => {
    store.clear();
  });

  it("refuses to delete the task if unlinking over the socket fails", async () => {
    store.set("tasks", [sampleTask]);
    const switchTask = vi.fn(async () => false);

    const { result } = renderHook(() =>
      useTimerScreen({
        liveTaskId: "task-1",
        liveTag: "Coding",
        switchTask,
      }),
    );

    await act(async () => {
      await result.current.dropLinkedTask();
    });

    expect(switchTask).toHaveBeenCalledWith({
      taskId: undefined,
      tag: "Coding",
      description: undefined,
    });
    expect(store.get("tasks")).toEqual([sampleTask]);
    expect(result.current.taskError).toBe(
      "Could not unlink task from the running session.",
    );
  });

  it("unlinks and deletes the task when switchTask succeeds", async () => {
    store.set("tasks", [sampleTask]);
    const switchTask = vi.fn(async () => true);

    const { result } = renderHook(() =>
      useTimerScreen({
        liveTaskId: "task-1",
        liveTag: "Coding",
        switchTask,
      }),
    );

    await act(async () => {
      await result.current.dropLinkedTask();
    });

    expect(store.get("tasks")).toEqual([]);
    expect(result.current.taskError).toBeNull();
  });

  it("marks a linked task done without unlinking and cycles goal display modes", () => {
    store.set("tasks", [sampleTask]);
    const switchTask = vi.fn(async () => true);

    const { result } = renderHook(() =>
      useTimerScreen({
        liveTaskId: "task-1",
        liveTag: "Coding",
        switchTask,
      }),
    );

    act(() => {
      result.current.markTaskDone();
    });

    const updated = store.get("tasks") as Task[];
    expect(updated[0]?.done).toBe(true);
    expect(result.current.isTaskDone).toBe(true);

    expect(result.current.goalDisplayMode).toBe("sessions");
    for (const expected of ["time", "both", "hidden", "sessions"] as const) {
      act(() => {
        result.current.toggleGoalDisplay();
      });
      expect(result.current.goalDisplayMode).toBe(expected);
      expect(store.get("goalDisplayMode")).toBe(expected);
    }
  });

  it("reads fresh task state so an externally completed task is not overwritten", () => {
    store.set("tasks", [sampleTask]);
    const switchTask = vi.fn(async () => true);

    const { result } = renderHook(() =>
      useTimerScreen({
        liveTaskId: "task-1",
        liveTag: "Coding",
        switchTask,
      }),
    );

    const externalCompletion = {
      ...sampleTask,
      done: true,
      completedAt: "2026-12-30T11:00:00Z",
    };
    store.set("tasks", [externalCompletion]);

    act(() => {
      result.current.markTaskDone();
    });

    expect((store.get("tasks") as Task[])[0]?.completedAt).toBe(
      "2026-12-30T11:00:00Z",
    );
    expect(result.current.hasPendingTask).toBe(false);
    expect(result.current.isTaskDone).toBe(true);
  });
});
