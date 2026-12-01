import { useState } from "react";
import { useInput } from "ink";
import type { Task } from "@types";
import {
  MAX_TASK_TITLE_LENGTH,
  applyTextInput,
  type CreateTaskInput,
} from "@utils";
import { useTagPicker } from "./useTagPicker";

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
  const [titleText, setTitleText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const {
    isCustomTagSelected,
    displayTag,
    cycleTag,
    cycleConcreteTag,
    refreshTags,
    handleCustomInput,
    resolveTag,
  } = useTagPicker();

  const clampedSelectedIndex =
    tasks.length === 0 ? 0 : Math.min(selectedIndex, tasks.length - 1);

  const openAddForm = () => {
    refreshTags();
    setFormField("title");
    setTitleText("");
    setFormError(null);
    setMode("add");
  };

  const submitForm = () => {
    const trimmedTitle = titleText.trim();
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
    if (isHelpOpen) return;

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
      if (formField === "tag") {
        if (key.leftArrow) {
          cycleTag(-1);
          return;
        }
        if (key.rightArrow) {
          cycleTag(1);
          return;
        }
      }

      if (formField === "title") {
        if (formError) setFormError(null);
        setTitleText((prev) =>
          applyTextInput(prev, input, key, MAX_TASK_TITLE_LENGTH),
        );
      } else if (formField === "tag" && isCustomTagSelected) {
        handleCustomInput(input, key);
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
      setSelectedIndex((prev) => wrapIndex(prev, -1, tasks.length));
      return;
    }
    if (key.downArrow) {
      setSelectedIndex((prev) => wrapIndex(prev, 1, tasks.length));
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
    titleText,
    displayTag,
    isCustomTagSelected,
    formError,
  };
};
