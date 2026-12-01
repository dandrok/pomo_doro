import React, { useState } from "react";
import { useInput } from "ink";
import {
  IS_TEST_MODE,
  config,
  DURATION_LIMITS,
  CUSTOM_TAG_OPTION,
  getAvailableTags,
  recordRecentTag,
  pruneStaleTasks,
  getActiveTasks,
  getTodayDate,
} from "@utils";
import type { Task } from "@types";

export type Field =
  | "focus"
  | "shortBreak"
  | "longBreak"
  | "task"
  | "tag"
  | "description"
  | "start";

export type DurationField = "focus" | "shortBreak" | "longBreak";

const isDurationField = (field: Field): field is DurationField => {
  return field === "focus" || field === "shortBreak" || field === "longBreak";
};

export type UseSessionSetupProps = {
  initialFocus: number;
  initialShortBreak: number;
  initialLongBreak: number;
  startFocusedOnStartButton: boolean;
  onStart: (
    focus: number,
    shortBreak: number,
    longBreak: number,
    tag: string,
    description: string,
    taskId?: string | undefined,
  ) => void;
  onCancel: VoidFunction;
  isHelpOpen?: boolean;
};

export const useSessionSetup = ({
  initialFocus,
  initialShortBreak,
  initialLongBreak,
  startFocusedOnStartButton,
  onStart,
  onCancel,
  isHelpOpen = false,
}: UseSessionSetupProps) => {
  const [durations, setDurations] = useState<Record<DurationField, number>>({
    focus: IS_TEST_MODE ? Math.round(initialFocus * 60) : initialFocus,
    shortBreak: IS_TEST_MODE
      ? Math.round(initialShortBreak * 60)
      : initialShortBreak,
    longBreak: IS_TEST_MODE
      ? Math.round(initialLongBreak * 60)
      : initialLongBreak,
  });

  const [activeTasks] = useState<Task[]>(() =>
    getActiveTasks(pruneStaleTasks(config.get("tasks") ?? [], getTodayDate())),
  );
  const hasTasks = activeTasks.length > 0;
  const fields: Field[] = hasTasks
    ? [
        "focus",
        "shortBreak",
        "longBreak",
        "task",
        "tag",
        "description",
        "start",
      ]
    : ["focus", "shortBreak", "longBreak", "tag", "description", "start"];

  // Null represents "None (manual)" at the end of the task cycle.
  const taskOptions: Array<Task | null> = [...activeTasks, null];
  const [taskOptionIdx, setTaskOptionIdx] = useState(0);
  const selectedTask = hasTasks ? (taskOptions[taskOptionIdx] ?? null) : null;

  const tagList = getAvailableTags();
  const resolveTagIndex = (tagName: string): number => {
    const idx = tagList.indexOf(tagName);
    if (idx !== -1) return idx;
    const customIdx = tagList.indexOf(CUSTOM_TAG_OPTION);
    return customIdx !== -1 ? customIdx : 0;
  };

  const [tagIndex, setTagIndex] = useState(() =>
    selectedTask ? resolveTagIndex(selectedTask.tag) : 0,
  );
  const [customTagText, setCustomTagText] = useState(() =>
    selectedTask && tagList.indexOf(selectedTask.tag) === -1
      ? selectedTask.tag
      : "",
  );
  const [descriptionText, setDescriptionText] = useState(
    () => selectedTask?.title ?? "",
  );

  const [activeIdx, setActiveIdx] = useState(
    startFocusedOnStartButton ? fields.length - 1 : 0,
  );
  const activeField = fields[activeIdx]!;

  const isCustomTagSelected = tagList[tagIndex] === CUSTOM_TAG_OPTION;
  const displayTag = isCustomTagSelected
    ? customTagText || "Type custom tag..."
    : tagList[tagIndex]!;
  const displayTask = selectedTask ? selectedTask.title : "None (manual)";

  const selectTaskOption = (nextIdx: number) => {
    setTaskOptionIdx(nextIdx);
    const task = taskOptions[nextIdx] ?? null;
    if (task) {
      const idx = resolveTagIndex(task.tag);
      setTagIndex(idx);
      setCustomTagText(tagList.indexOf(task.tag) === -1 ? task.tag : "");
      setDescriptionText(task.title);
    } else {
      setTagIndex(0);
      setCustomTagText("");
      setDescriptionText("");
    }
  };

  const adjustDuration = (field: DurationField, increment: number) => {
    const limit = DURATION_LIMITS[field];
    setDurations((prev) => ({
      ...prev,
      [field]: Math.max(
        limit.min,
        Math.min(limit.max, prev[field] + increment),
      ),
    }));
  };

  const triggerStart = () => {
    let finalTag = tagList[tagIndex]!;
    if (isCustomTagSelected) {
      finalTag = customTagText.trim() || "General";
    }

    recordRecentTag(finalTag);

    const focusVal = IS_TEST_MODE ? durations.focus / 60 : durations.focus;
    const shortVal = IS_TEST_MODE
      ? durations.shortBreak / 60
      : durations.shortBreak;
    const longVal = IS_TEST_MODE
      ? durations.longBreak / 60
      : durations.longBreak;

    onStart(
      focusVal,
      shortVal,
      longVal,
      finalTag,
      descriptionText.trim(),
      selectedTask?.id,
    );
  };

  useInput((input, key) => {
    if (isHelpOpen) return;

    if (key.upArrow) {
      setActiveIdx((prev) => (prev === 0 ? fields.length - 1 : prev - 1));
      return;
    }
    if (key.downArrow) {
      setActiveIdx((prev) => (prev === fields.length - 1 ? 0 : prev + 1));
      return;
    }
    if (key.escape) {
      onCancel();
      return;
    }
    if (key.return) {
      if (activeField === "start") {
        triggerStart();
      } else {
        setActiveIdx((prev) => (prev === fields.length - 1 ? 0 : prev + 1));
      }
      return;
    }

    if (key.leftArrow || key.rightArrow) {
      const delta = key.leftArrow ? -1 : 1;
      if (isDurationField(activeField)) {
        adjustDuration(activeField, delta);
      } else if (activeField === "task") {
        const nextIdx =
          (taskOptionIdx + delta + taskOptions.length) % taskOptions.length;
        selectTaskOption(nextIdx);
      } else if (activeField === "tag") {
        setTaskOptionIdx(taskOptions.length - 1);
        setTagIndex((prev) => (prev + delta + tagList.length) % tagList.length);
      }
      return;
    }

    const isPrintable =
      !key.ctrl && !key.meta && input.length >= 1 && /^[ -~]+$/.test(input);
    const handleTextInput = (
      setter: React.Dispatch<React.SetStateAction<string>>,
      maxLength: number,
    ) => {
      if (key.backspace || key.delete) {
        setter((prev) => prev.slice(0, -1));
      } else if (isPrintable) {
        setter((prev) => (prev + input).slice(0, maxLength));
      }
    };

    if (activeField === "tag" && isCustomTagSelected) {
      setTaskOptionIdx(taskOptions.length - 1);
      handleTextInput(setCustomTagText, 20);
    } else if (activeField === "description") {
      setTaskOptionIdx(taskOptions.length - 1);
      handleTextInput(setDescriptionText, 50);
    }
  });

  return {
    durations,
    activeField,
    hasTasks,
    displayTask,
    displayTag,
    descriptionText,
    isCustomTagSelected,
  };
};
