import {
  config,
  createTask,
  pruneStaleTasks,
  getTodayDate,
  setTaskDone,
  formatTaskProgress,
  recordRecentTag,
  type AddTaskArgs,
} from "@utils";
import type { Task } from "@types";

const loadTasks = (): Task[] => {
  const stored = config.get("tasks") ?? [];
  const pruned = pruneStaleTasks(stored, getTodayDate());
  if (pruned.length !== stored.length) {
    config.set("tasks", pruned);
  }
  return pruned;
};

const pickTaskAtIndex = (tasks: Task[], taskIndex: number): Task => {
  const target = tasks[taskIndex - 1];
  if (!target) {
    throw new Error(
      `Task #${taskIndex} not found. Run 'pomo todo' to see your tasks.`,
    );
  }
  return target;
};

export const resolveTaskByIndex = (taskIndex: number): Task =>
  pickTaskAtIndex(loadTasks(), taskIndex);

export const runAddTaskCommand = (
  input: AddTaskArgs,
  asJson = false,
): number => {
  const tasks = loadTasks();
  const task = createTask(input, getTodayDate());
  recordRecentTag(task.tag);
  config.set("tasks", [...tasks, task]);

  if (asJson) {
    console.log(JSON.stringify(task, null, 2));
    return 0;
  }

  console.log(`Added: [${task.tag}] ${task.title}`);
  return 0;
};

export const runTodoCommand = (asJson = false): number => {
  const tasks = loadTasks();

  if (asJson) {
    console.log(JSON.stringify({ tasks }, null, 2));
    return 0;
  }

  if (tasks.length === 0) {
    console.log('No tasks in Todo. Add one with `pomo add "<title>"`.');
    return 0;
  }

  tasks.forEach((task, idx) => {
    const check = task.done ? "[✓]" : "[ ]";
    const progress = formatTaskProgress(task);
    const suffix = progress ? ` ${progress}` : "";
    console.log(`${idx + 1}. ${check} ${task.title} [${task.tag}]${suffix}`);
  });
  return 0;
};

export const runDoneTaskCommand = (
  taskIndex: number,
  asJson = false,
): number => {
  const tasks = loadTasks();
  const target = pickTaskAtIndex(tasks, taskIndex);
  const updated = setTaskDone(tasks, target.id, true);
  config.set("tasks", updated);
  const finished = updated.find((t) => t.id === target.id) ?? target;

  if (asJson) {
    console.log(JSON.stringify(finished, null, 2));
    return 0;
  }

  console.log(`Done: [✓] ${finished.title} [${finished.tag}]`);
  return 0;
};
