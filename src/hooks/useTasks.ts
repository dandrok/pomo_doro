import { useState, useCallback } from "react";
import type { Task } from "@types";
import {
  config,
  getTodayDate,
  pruneStaleTasks,
  getActiveTasks,
  createTask,
  toggleTaskDone,
  setTaskDone,
  deleteTask,
  recordRecentTag,
  type CreateTaskInput,
} from "@utils";

const loadPrunedTasks = (preserveId?: string): Task[] => {
  const stored = config.get("tasks") ?? [];
  const pruned = pruneStaleTasks(stored, getTodayDate());
  const prunedIds = new Set(pruned.map((task) => task.id));
  const kept = preserveId
    ? stored.filter((task) => task.id === preserveId || prunedIds.has(task.id))
    : pruned;
  if (kept.length !== stored.length) {
    config.set("tasks", kept);
  }
  return kept;
};

/** Manage persistent tasks with automatic cleanup of old completed items. */
export const useTasks = () => {
  const [tasks, setTasks] = useState<Task[]>(() => loadPrunedTasks());

  const commit = useCallback(
    (updater: (current: Task[]) => Task[], preserveId?: string) => {
      const fresh = loadPrunedTasks(preserveId);
      const next = updater(fresh);
      config.set("tasks", next);
      setTasks(next);
      return next;
    },
    [],
  );

  const addTask = useCallback(
    (input: CreateTaskInput): Task | null => {
      if (!input.title.trim()) return null;
      const task = createTask(input, getTodayDate());
      recordRecentTag(task.tag);
      commit((current) => [...current, task]);
      return task;
    },
    [commit],
  );

  const toggleDone = useCallback(
    (id: string) => {
      commit((current) => toggleTaskDone(current, id), id);
    },
    [commit],
  );

  const markDone = useCallback(
    (id: string, done = true) => {
      commit((current) => setTaskDone(current, id, done), id);
    },
    [commit],
  );

  const removeTask = useCallback(
    (id: string) => {
      commit((current) => deleteTask(current, id));
    },
    [commit],
  );

  return {
    tasks,
    activeTasks: getActiveTasks(tasks),
    addTask,
    toggleDone,
    markDone,
    removeTask,
  };
};
