import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useStdin } from "ink";
import type { EventEmitter } from "node:events";
import { getTodayDate } from "@utils";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  },
}));

const { useSessionSetup } = await import("./useSessionSetup");

// Ink has no public testing utility and this project has no ink-testing-library
// dependency, so keypresses are simulated by emitting directly on the same
// internal_eventEmitter useInput subscribes to outside of a real terminal render tree.
const getEventEmitter = (stdin: ReturnType<typeof useStdin>) =>
  (stdin as unknown as { internal_eventEmitter: EventEmitter })
    .internal_eventEmitter;

const press = (emitter: EventEmitter, data: string) => {
  act(() => {
    emitter.emit("input", data);
  });
};

const ESCAPE = "\u001B";
const ENTER = "\r";
const DOWN_ARROW = "\u001B[B";
const RIGHT_ARROW = "\u001B[C";

const baseProps = {
  initialFocus: 25,
  initialShortBreak: 5,
  initialLongBreak: 15,
  startFocusedOnStartButton: false,
  onStart: vi.fn(),
};

describe("useSessionSetup", () => {
  beforeEach(() => {
    store.clear();
  });

  it("responds to navigation and escape when help is closed", () => {
    const onCancel = vi.fn();
    const { result } = renderHook(() => ({
      setup: useSessionSetup({ ...baseProps, onCancel, isHelpOpen: false }),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    expect(result.current.setup.activeField).toBe("focus");

    press(emitter, DOWN_ARROW);
    expect(result.current.setup.activeField).toBe("shortBreak");

    press(emitter, ESCAPE);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("ignores navigation and escape while help is open", () => {
    const onCancel = vi.fn();
    const { result } = renderHook(() => ({
      setup: useSessionSetup({ ...baseProps, onCancel, isHelpOpen: true }),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    press(emitter, DOWN_ARROW);
    expect(result.current.setup.activeField).toBe("focus");

    press(emitter, ESCAPE);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("auto-selects first active todo task and allows switching to manual", () => {
    store.set("tasks", [
      {
        id: "todo-1",
        title: "Refactor auth",
        tag: "Coding",
        date: getTodayDate(),
        done: false,
        pomodorosCompleted: 0,
        createdAt: "2026-12-01T08:00:00Z",
      },
    ]);

    const onStart = vi.fn();
    const { result } = renderHook(() => ({
      setup: useSessionSetup({
        ...baseProps,
        startFocusedOnStartButton: true,
        onStart,
        onCancel: vi.fn(),
      }),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    expect(result.current.setup.hasTasks).toBe(true);
    expect(result.current.setup.displayTask).toBe("Refactor auth");
    expect(result.current.setup.displayTag).toBe("Coding");
    expect(result.current.setup.descriptionText).toBe("Refactor auth");

    press(emitter, ENTER);
    expect(onStart).toHaveBeenCalledWith(
      25,
      5,
      15,
      "Coding",
      "Refactor auth",
      "todo-1",
    );

    // Cycle Task to None (manual)
    press(emitter, DOWN_ARROW);
    press(emitter, DOWN_ARROW);
    press(emitter, DOWN_ARROW);
    press(emitter, DOWN_ARROW);
    expect(result.current.setup.activeField).toBe("task");

    press(emitter, RIGHT_ARROW);
    expect(result.current.setup.displayTask).toBe("None (manual)");
    expect(result.current.setup.descriptionText).toBe("");
  });
});
