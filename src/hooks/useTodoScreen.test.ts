// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useStdin } from "ink";
import type { EventEmitter } from "node:events";
import type { Task } from "@types";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  },
}));

const { useTodoScreen } = await import("./useTodoScreen");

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
const TAB = "\t";
const UP_ARROW = "\u001B[A";
const DOWN_ARROW = "\u001B[B";
const CTRL_SHIFT_LEFT = "\u001B[1;6D";

const sampleTask = (overrides: Partial<Task> = {}): Task => ({
  id: "t1",
  title: "Write parser tests",
  tag: "Coding",
  date: "2026-12-01",
  done: false,
  pomodorosCompleted: 0,
  createdAt: "2026-12-01T08:00:00Z",
  ...overrides,
});

describe("useTodoScreen", () => {
  beforeEach(() => {
    store.clear();
  });

  const makeProps = (overrides: Record<string, unknown> = {}) => ({
    tasks: [
      sampleTask({ id: "t1", title: "Task 1" }),
      sampleTask({ id: "t2", title: "Task 2" }),
    ],
    onStartTask: vi.fn(),
    onBack: vi.fn(),
    onAddTask: vi.fn(() => sampleTask({ id: "t3", title: "New" })),
    onToggleDone: vi.fn(),
    onRemoveTask: vi.fn(),
    ...overrides,
  });

  it("navigates list, starts task on Enter, toggles done, and deletes on x", () => {
    const props = makeProps();
    const { result } = renderHook(() => ({
      screen: useTodoScreen(props),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    press(emitter, DOWN_ARROW);
    expect(result.current.screen.selectedIndex).toBe(1);

    press(emitter, " ");
    expect(props.onToggleDone).toHaveBeenCalledWith("t2");

    press(emitter, "x");
    expect(props.onRemoveTask).toHaveBeenCalledWith("t2");

    press(emitter, ENTER);
    expect(props.onStartTask).toHaveBeenCalledWith(props.tasks[1]);
  });

  it("opens add form on Enter when the list is empty", () => {
    const props = makeProps({ tasks: [] });
    const { result } = renderHook(() => ({
      screen: useTodoScreen(props),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    press(emitter, ENTER);
    expect(result.current.screen.mode).toBe("add");
  });

  it("adds a task with Tab tag cycling and blocks empty title", () => {
    const props = makeProps();
    const { result } = renderHook(() => ({
      screen: useTodoScreen(props),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    press(emitter, "a");
    press(emitter, ENTER);
    expect(result.current.screen.formError).toBe("Title cannot be empty");

    press(emitter, "Fix bug");
    press(emitter, TAB);
    press(emitter, ENTER);

    expect(props.onAddTask).toHaveBeenCalledWith({
      title: "Fix bug",
      tag: "Coding",
    });
    expect(result.current.screen.mode).toBe("list");
  });

  it("ignores keys while help overlay is open", () => {
    const props = makeProps({ isHelpOpen: true });
    const { result } = renderHook(() => ({
      screen: useTodoScreen(props),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    press(emitter, ESCAPE);
    press(emitter, "a");
    expect(props.onBack).not.toHaveBeenCalled();
    expect(result.current.screen.mode).toBe("list");
  });

  it("supports cursor word selection and replacement inside task title", () => {
    const props = makeProps();
    const { result } = renderHook(() => ({
      screen: useTodoScreen(props),
      stdin: useStdin(),
    }));
    const emitter = getEventEmitter(result.current.stdin);

    press(emitter, "a");
    press(emitter, "hello world");
    press(emitter, CTRL_SHIFT_LEFT);
    expect(result.current.screen.titleState.selectionAnchor).toBe(11);
    expect(result.current.screen.titleState.cursor).toBe(6);

    press(emitter, "pomo");
    press(emitter, ENTER);

    expect(props.onAddTask).toHaveBeenCalledWith({
      title: "hello pomo",
      tag: "General",
    });
  });

  it("clamps stale selection index before wrapping on Up/Down after list shrinks", () => {
    const initialTasks = [
      sampleTask({ id: "t1", title: "Task 1" }),
      sampleTask({ id: "t2", title: "Task 2" }),
      sampleTask({ id: "t3", title: "Task 3" }),
    ];
    const props = makeProps({ tasks: initialTasks });
    const { result, rerender } = renderHook(
      ({ tasks }) => ({
        screen: useTodoScreen({ ...props, tasks }),
        stdin: useStdin(),
      }),
      { initialProps: { tasks: initialTasks } },
    );
    const emitter = getEventEmitter(result.current.stdin);

    // Move to index 2 (last item), then shrink the list to 2 items.
    press(emitter, DOWN_ARROW);
    press(emitter, DOWN_ARROW);
    expect(result.current.screen.selectedIndex).toBe(2);

    rerender({ tasks: initialTasks.slice(0, 2) });
    expect(result.current.screen.selectedIndex).toBe(1);

    // Pressing Up from clamped index 1 must land on 0, not stay on 1.
    press(emitter, UP_ARROW);
    expect(result.current.screen.selectedIndex).toBe(0);

    // Move back to last (index 1) and test Down wrapping cleanly after another shrink
    rerender({ tasks: initialTasks.slice(0, 2) });
    press(emitter, DOWN_ARROW);
    expect(result.current.screen.selectedIndex).toBe(1);
    rerender({ tasks: initialTasks.slice(0, 1) });
    press(emitter, DOWN_ARROW);
    expect(result.current.screen.selectedIndex).toBe(0);
  });
});
