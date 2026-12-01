import crypto from "node:crypto";
import type { Task } from "@types";

export const TASK_RETENTION_DAYS = 7;
export const MAX_TASK_TITLE_LENGTH = 60;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/** Current UTC calendar date as YYYY-MM-DD, matching session history keys. */
export const getTodayDate = (now: Date = new Date()): string =>
  now.toISOString().split("T")[0]!;

const daysBetween = (earlierDate: string, laterDate: string): number => {
  if (!DATE_RE.test(earlierDate) || !DATE_RE.test(laterDate)) {
    return Number.POSITIVE_INFINITY;
  }
  const earlierMs = Date.parse(`${earlierDate}T00:00:00Z`);
  const laterMs = Date.parse(`${laterDate}T00:00:00Z`);
  return Math.floor((laterMs - earlierMs) / MS_PER_DAY);
};

export type CreateTaskInput = {
  title: string;
  tag?: string | undefined;
};

/** Create a new task; throws if the trimmed title is empty. */
export const createTask = (
  input: CreateTaskInput,
  today: string = getTodayDate(),
  nowIso: string = new Date().toISOString(),
): Task => {
  const title = input.title.trim().slice(0, MAX_TASK_TITLE_LENGTH);
  if (!title) {
    throw new Error("Task title cannot be empty.");
  }

  const tag = input.tag?.trim() || "General";

  return {
    id: crypto.randomUUID(),
    title,
    tag,
    date: today,
    done: false,
    pomodorosCompleted: 0,
    createdAt: nowIso,
  };
};

/**
 * Drop completed tasks from prior days and expire uncompleted tasks
 * older than TASK_RETENTION_DAYS so the list stays light.
 */
export const pruneStaleTasks = (
  tasks: Task[],
  today: string = getTodayDate(),
): Task[] =>
  tasks.filter((task) => {
    if (task.date >= today) return true;
    if (task.done) return false;
    return daysBetween(task.date, today) <= TASK_RETENTION_DAYS;
  });

export const getActiveTasks = (tasks: Task[]): Task[] =>
  tasks.filter((task) => !task.done);

export const setTaskDone = (
  tasks: Task[],
  id: string,
  done: boolean,
  nowIso: string = new Date().toISOString(),
): Task[] =>
  tasks.map((task) => {
    if (task.id !== id) return task;
    if (!done) {
      const rest = { ...task, done: false };
      delete rest.completedAt;
      return rest;
    }
    return {
      ...task,
      done: true,
      completedAt: nowIso,
    };
  });

export const toggleTaskDone = (
  tasks: Task[],
  id: string,
  nowIso: string = new Date().toISOString(),
): Task[] => {
  const target = tasks.find((task) => task.id === id);
  if (!target) return tasks;
  return setTaskDone(tasks, id, !target.done, nowIso);
};

export const deleteTask = (tasks: Task[], id: string): Task[] =>
  tasks.filter((task) => task.id !== id);

export const incrementTaskPomodoro = (tasks: Task[], id: string): Task[] =>
  tasks.map((task) =>
    task.id === id
      ? { ...task, pomodorosCompleted: task.pomodorosCompleted + 1 }
      : task,
  );

export const formatTaskProgress = (task: Task): string =>
  task.pomodorosCompleted > 0 ? `◈ ${task.pomodorosCompleted}` : "";
