import { useState } from "react";
import { useInput } from "ink";
import {
  IS_TEST_MODE,
  config,
  DURATION_LIMITS,
  recordRecentTag,
  pruneStaleTasks,
  getActiveTasks,
  getTodayDate,
  applyTextInput,
} from "@utils";
import type { Task } from "@types";
import { useTagPicker } from "./useTagPicker";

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

  const {
    isCustomTagSelected,
    displayTag,
    cycleTag,
    setTagByName,
    handleCustomInput,
    resolveTag,
  } = useTagPicker(selectedTask?.tag);
  const [descriptionText, setDescriptionText] = useState(
    () => selectedTask?.title ?? "",
  );

  const [activeIdx, setActiveIdx] = useState(
    startFocusedOnStartButton ? fields.length - 1 : 0,
  );
  const activeField = fields[activeIdx]!;
  const displayTask = selectedTask ? selectedTask.title : "None (manual)";

  const selectTaskOption = (nextIdx: number) => {
    setTaskOptionIdx(nextIdx);
    const task = taskOptions[nextIdx] ?? null;
    if (task) {
      setTagByName(task.tag);
      setDescriptionText(task.title);
    } else {
      setTagByName();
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
    const finalTag = resolveTag();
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
        cycleTag(delta);
      }
      return;
    }

    if (activeField === "tag" && isCustomTagSelected) {
      setTaskOptionIdx(taskOptions.length - 1);
      handleCustomInput(input, key);
    } else if (activeField === "description") {
      setTaskOptionIdx(taskOptions.length - 1);
      setDescriptionText((prev) => applyTextInput(prev, input, key, 50));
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
