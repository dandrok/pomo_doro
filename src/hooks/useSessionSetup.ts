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
  MAX_TASK_TITLE_LENGTH,
} from "@utils";
import type { Task } from "@types";
import { useTagPicker } from "./useTagPicker";
import { useTextInput } from "./useTextInput";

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
    canCycleWithArrows,
    customTagState,
    displayTag,
    cycleTag,
    cycleConcreteTag,
    setTagByName,
    handleCustomInput,
    resolveTag,
  } = useTagPicker(selectedTask?.tag);
  const description = useTextInput(
    selectedTask?.title ?? "",
    MAX_TASK_TITLE_LENGTH,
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
      description.setValue(task.title);
    } else {
      setTagByName();
      description.setValue("");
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
      description.state.value.trim(),
      selectedTask?.id,
    );
  };

  useInput((input, key) => {
    if (isHelpOpen || key.eventType === "release") return;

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

    if (activeField === "description") {
      const prevValue = description.state.value;
      const next = description.handleKey(input, key);
      if (next.value !== prevValue) {
        setTaskOptionIdx(taskOptions.length - 1);
      }
      return;
    }

    if (activeField === "tag") {
      if (key.tab) {
        setTaskOptionIdx(taskOptions.length - 1);
        cycleConcreteTag();
        return;
      }
      if (
        (key.leftArrow || key.rightArrow) &&
        canCycleWithArrows &&
        !key.shift &&
        !key.ctrl
      ) {
        setTaskOptionIdx(taskOptions.length - 1);
        cycleTag(key.leftArrow ? -1 : 1);
        return;
      }
      if (isCustomTagSelected) {
        const prevValue = customTagState.value;
        const next = handleCustomInput(input, key);
        if (next.value !== prevValue) {
          setTaskOptionIdx(taskOptions.length - 1);
        }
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
      }
    }
  });

  return {
    durations,
    activeField,
    hasTasks,
    displayTask,
    displayTag,
    customTagState,
    canCycleTagArrows: canCycleWithArrows,
    descriptionText: description.state.value,
    descriptionState: description.state,
    isCustomTagSelected,
  };
};
