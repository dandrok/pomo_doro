import { useState } from "react";
import { useInput } from "ink";
import type { Task } from "@types";
import { MAX_TASK_TITLE_LENGTH, type CreateTaskInput } from "@utils";
import { useTagPicker } from "./useTagPicker";
import { useTextInput } from "./useTextInput";

export type TodoMode = "list" | "add";
export type TodoFormField = "title" | "tag";

export type UseTodoScreenProps = {
  tasks: Task[];
  onStartTask: (task: Task) => void;
  onBack: VoidFunction;
  onAddTask: (input: CreateTaskInput) => Task | null;
  onToggleDone: (id: string) => void;
  onRemoveTask: (id: string) => void;
  isHelpOpen?: boolean;
  onToggleHelp?: VoidFunction;
};

const clampIndex = (index: number, length: number): number =>
  length <= 0 ? 0 : Math.max(0, Math.min(index, length - 1));

const wrapIndex = (index: number, delta: number, length: number): number => {
  if (length <= 0) return 0;
  return (index + delta + length) % length;
};

const initialTaskIndex = (tasks: Task[]): number => {
  const firstActive = tasks.findIndex((task) => !task.done);
  return firstActive !== -1 ? firstActive : 0;
};

/** Minimal keyboard state machine for the Todo checklist and inline Add drawer. */
export const useTodoScreen = ({
  tasks,
  onStartTask,
  onBack,
  onAddTask,
  onToggleDone,
  onRemoveTask,
  isHelpOpen = false,
  onToggleHelp,
}: UseTodoScreenProps) => {
  const [mode, setMode] = useState<TodoMode>("list");
  const [selectedIndex, setSelectedIndex] = useState(() =>
    initialTaskIndex(tasks),
  );

  const [formField, setFormField] = useState<TodoFormField>("title");
  const title = useTextInput("", MAX_TASK_TITLE_LENGTH);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    isCustomTagSelected,
    canCycleWithArrows,
    customTagState,
    displayTag,
    cycleTag,
    cycleConcreteTag,
    refreshTags,
    handleCustomInput,
    resolveTag,
  } = useTagPicker();

  const clampedSelectedIndex = clampIndex(selectedIndex, tasks.length);

  const openAddForm = () => {
    refreshTags();
    setFormField("title");
    title.setValue("");
    setFormError(null);
    setMode("add");
  };

  const submitForm = () => {
    const trimmedTitle = title.state.value.trim();
    if (!trimmedTitle) {
      setFormError("Title cannot be empty");
      return;
    }

    onAddTask({ title: trimmedTitle, tag: resolveTag() });
    setSelectedIndex(tasks.length);
    setFormError(null);
    setMode("list");
  };

  useInput((input, key) => {
    if (isHelpOpen || key.eventType === "release") return;

    if (mode === "add") {
      if (key.escape) {
        setFormError(null);
        setMode("list");
        return;
      }
      if (key.tab) {
        cycleConcreteTag();
        return;
      }
      if (key.upArrow || key.downArrow) {
        setFormField((prev) => (prev === "title" ? "tag" : "title"));
        return;
      }
      if (key.return) {
        submitForm();
        return;
      }

      if (formField === "title") {
        const next = title.handleKey(input, key);
        if (formError && next.value.trim()) setFormError(null);
        return;
      }

      if (formField === "tag") {
        if (
          (key.leftArrow || key.rightArrow) &&
          canCycleWithArrows &&
          !key.shift &&
          !key.ctrl
        ) {
          cycleTag(key.leftArrow ? -1 : 1);
          return;
        }
        if (isCustomTagSelected) {
          handleCustomInput(input, key);
        }
      }
      return;
    }

    if (input === "h" && onToggleHelp) {
      onToggleHelp();
      return;
    }
    if (key.escape) {
      onBack();
      return;
    }
    if (input === "a") {
      openAddForm();
      return;
    }

    const current = tasks[clampedSelectedIndex];
    if (!current) {
      if (key.return) openAddForm();
      return;
    }

    if (key.upArrow) {
      setSelectedIndex((prev) =>
        wrapIndex(clampIndex(prev, tasks.length), -1, tasks.length),
      );
      return;
    }
    if (key.downArrow) {
      setSelectedIndex((prev) =>
        wrapIndex(clampIndex(prev, tasks.length), 1, tasks.length),
      );
      return;
    }
    if (key.return) {
      onStartTask(current);
      return;
    }
    if (input === " ") {
      onToggleDone(current.id);
      return;
    }
    if (input === "x") {
      onRemoveTask(current.id);
    }
  });

  return {
    mode,
    selectedIndex: clampedSelectedIndex,
    formField,
    titleState: title.state,
    customTagState,
    canCycleTagArrows: canCycleWithArrows,
    displayTag,
    isCustomTagSelected,
    formError,
  };
};
