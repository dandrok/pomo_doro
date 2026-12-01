import { useState } from "react";
import { useInput } from "ink";
import type { Task } from "@types";
import {
  CUSTOM_TAG_OPTION,
  MAX_TASK_TITLE_LENGTH,
  getAvailableTags,
  type CreateTaskInput,
} from "@utils";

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
  const [tagList, setTagList] = useState<string[]>(getAvailableTags);
  const [tagIndex, setTagIndex] = useState(0);
  const [customTagText, setCustomTagText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const clampedSelectedIndex =
    tasks.length === 0 ? 0 : Math.min(selectedIndex, tasks.length - 1);

  const isCustomTagSelected = tagList[tagIndex] === CUSTOM_TAG_OPTION;
  const displayTag = isCustomTagSelected
    ? customTagText || "Type custom tag..."
    : (tagList[tagIndex] ?? "General");

  const openAddForm = () => {
    setTagList(getAvailableTags());
    setFormField("title");
    setTitleText("");
    setTagIndex(0);
    setCustomTagText("");
    setFormError(null);
    setMode("add");
  };

  const cycleConcreteTag = () => {
    const selectable = tagList.filter((t) => t !== CUSTOM_TAG_OPTION);
    if (selectable.length === 0) return;
    const currentTag = tagList[tagIndex];
    const currPos = currentTag ? selectable.indexOf(currentTag) : -1;
    const nextTag = selectable[(currPos + 1) % selectable.length]!;
    const nextIdx = tagList.indexOf(nextTag);
    if (nextIdx !== -1) setTagIndex(nextIdx);
  };

  const submitForm = () => {
    const trimmedTitle = titleText.trim();
    if (!trimmedTitle) {
      setFormError("Title cannot be empty");
      return;
    }

    const resolvedTag = isCustomTagSelected
      ? customTagText.trim() || "General"
      : (tagList[tagIndex] ?? "General");

    onAddTask({ title: trimmedTitle, tag: resolvedTag });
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
          setTagIndex((prev) => wrapIndex(prev, -1, tagList.length));
          return;
        }
        if (key.rightArrow) {
          setTagIndex((prev) => wrapIndex(prev, 1, tagList.length));
          return;
        }
      }

      const isPrintable =
        !key.ctrl && !key.meta && input.length >= 1 && /^[ -~]+$/.test(input);
      const applyTextKey = (
        setter: React.Dispatch<React.SetStateAction<string>>,
        maxLength: number,
      ) => {
        if (key.backspace || key.delete) {
          setter((prev) => prev.slice(0, -1));
        } else if (isPrintable) {
          setter((prev) => (prev + input).slice(0, maxLength));
        }
      };

      if (formField === "title") {
        if (formError) setFormError(null);
        applyTextKey(setTitleText, MAX_TASK_TITLE_LENGTH);
      } else if (formField === "tag" && isCustomTagSelected) {
        applyTextKey(setCustomTagText, 20);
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
