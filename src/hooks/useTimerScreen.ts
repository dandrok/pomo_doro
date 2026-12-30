import { useState, useCallback } from "react";
import { config, setTaskDone, deleteTask } from "@utils";
import type { GoalDisplayMode } from "@types";
import type { TaskUpdatePayload } from "../core";

const GOAL_DISPLAY_ORDER: GoalDisplayMode[] = [
  "sessions",
  "time",
  "both",
  "hidden",
];

type UseTimerScreenProps = {
  liveTaskId?: string | undefined;
  liveTag?: string | undefined;
  switchTask: (next: TaskUpdatePayload) => Promise<boolean>;
};

/**
 * Manages Timer screen preferences and linked-task actions outside the
 * session clock itself.
 */
export const useTimerScreen = ({
  liveTaskId,
  liveTag,
  switchTask,
}: UseTimerScreenProps) => {
  const [goalDisplayMode, setGoalDisplayMode] = useState<GoalDisplayMode>(
    () => config.get("goalDisplayMode") ?? "sessions",
  );
  const [doneTaskId, setDoneTaskId] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);

  const storedTasks = config.get("tasks") ?? [];
  const activeTask = liveTaskId
    ? storedTasks.find((t) => t.id === liveTaskId)
    : undefined;
  const hasPendingTask = Boolean(activeTask && !activeTask.done);
  const isTaskDone = Boolean(
    liveTaskId && (activeTask?.done || doneTaskId === liveTaskId),
  );

  const markTaskDone = useCallback(() => {
    if (!liveTaskId) return;
    const current = (config.get("tasks") ?? []).find(
      (t) => t.id === liveTaskId,
    );
    if (!current) return;
    if (current.done) {
      setDoneTaskId(current.id);
      setTaskError(null);
      return;
    }
    config.set(
      "tasks",
      setTaskDone(config.get("tasks") ?? [], current.id, true),
    );
    setDoneTaskId(current.id);
    setTaskError(null);
  }, [liveTaskId]);

  const dropLinkedTask = useCallback(async () => {
    if (!liveTaskId) return;
    const current = (config.get("tasks") ?? []).find(
      (t) => t.id === liveTaskId,
    );
    if (!current) return;
    const unlinked = await switchTask({
      taskId: undefined,
      tag: liveTag,
      description: undefined,
    });
    if (!unlinked) {
      setTaskError("Could not unlink task from the running session.");
      return;
    }
    config.set("tasks", deleteTask(config.get("tasks") ?? [], current.id));
    setDoneTaskId(null);
    setTaskError(null);
  }, [liveTaskId, liveTag, switchTask]);

  const toggleGoalDisplay = useCallback(() => {
    setGoalDisplayMode((prev) => {
      const idx = GOAL_DISPLAY_ORDER.indexOf(prev);
      const next = GOAL_DISPLAY_ORDER[(idx + 1) % GOAL_DISPLAY_ORDER.length]!;
      config.set("goalDisplayMode", next);
      return next;
    });
  }, []);

  return {
    goalDisplayMode,
    activeTask,
    hasPendingTask,
    isTaskDone,
    taskError,
    markTaskDone,
    dropLinkedTask,
    toggleGoalDisplay,
  };
};
