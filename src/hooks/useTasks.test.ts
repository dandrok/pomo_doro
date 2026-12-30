// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getTodayDate } from "@utils";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  },
}));

const { useTasks } = await import("./useTasks");

describe("useTasks", () => {
  beforeEach(() => {
    store.clear();
  });

  it("adds, toggles, and removes tasks", () => {
    const { result } = renderHook(() => useTasks());

    act(() => {
      result.current.addTask({
        title: "Write task hook tests",
        tag: "Testing",
      });
    });

    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.activeTasks).toHaveLength(1);
    expect(store.get("recentTags")).toContain("Testing");

    const id = result.current.tasks[0]!.id;

    act(() => {
      result.current.toggleDone(id);
    });
    expect(result.current.tasks[0]?.done).toBe(true);
    expect(result.current.activeTasks).toHaveLength(0);

    act(() => {
      result.current.removeTask(id);
    });
    expect(result.current.tasks).toHaveLength(0);
  });

  it("ignores blank task titles and prunes stale prior-day completed tasks", () => {
    const yesterdayDate = new Date(Date.now() - 86_400_000)
      .toISOString()
      .split("T")[0]!;

    store.set("tasks", [
      {
        id: "old-done",
        title: "Already finished",
        tag: "General",
        date: yesterdayDate,
        done: true,
        pomodorosCompleted: 1,
        createdAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "old-open",
        title: "Still open",
        tag: "Coding",
        date: yesterdayDate,
        done: false,
        pomodorosCompleted: 1,
        createdAt: "2026-01-01T00:00:00Z",
      },
    ]);

    const { result } = renderHook(() => useTasks());
    expect(result.current.tasks.map((t) => t.id)).toEqual(["old-open"]);

    act(() => {
      expect(result.current.addTask({ title: "   " })).toBeNull();
      result.current.addTask({ title: "New today", tag: "Learning" });
    });

    expect(result.current.tasks[1]?.date).toBe(getTodayDate());
  });

  it("allows reopening a prior-day completed task without pruning it out first", () => {
    const yesterdayDate = new Date(Date.now() - 86_400_000)
      .toISOString()
      .split("T")[0]!;

    const { result } = renderHook(() => useTasks());

    // Simulate config still holding yesterday's done task across a midnight boundary
    // while another session was already mounted.
    store.set("tasks", [
      {
        id: "midnight-done",
        title: "Crossed midnight done",
        tag: "Coding",
        date: yesterdayDate,
        done: true,
        pomodorosCompleted: 1,
        createdAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "midnight-open",
        title: "Crossed midnight open",
        tag: "Coding",
        date: yesterdayDate,
        done: false,
        pomodorosCompleted: 0,
        createdAt: "2026-01-01T00:00:00Z",
      },
    ]);

    act(() => {
      result.current.toggleDone("midnight-done");
    });
    expect(
      result.current.tasks.find((t) => t.id === "midnight-done")?.done,
    ).toBe(false);

    act(() => {
      result.current.toggleDone("midnight-open");
    });
    expect(
      result.current.tasks.find((t) => t.id === "midnight-open")?.done,
    ).toBe(true);
  });
});
