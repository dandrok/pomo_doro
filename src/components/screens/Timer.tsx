import React, { useState } from "react";
import { useInput, Box, Text } from "ink";
import { usePomodoroSession, useHelp } from "@hooks";
import { ProgressBar, FooterBar, HelpOverlay, HELP_CONTROL } from "@ui";
import { config, setTaskDone, deleteTask, formatTaskProgress } from "@utils";
import type { Mode, GoalDisplayMode } from "@types";

type TimerProps = {
  focus: number;
  shortBreak: number;
  longBreak: number;
  tag?: string | undefined;
  description?: string | undefined;
  taskId?: string | undefined;
  initialSecondsRemaining?: number | undefined;
  initialMode?: Mode | undefined;
  initialPomodoroCount?: number | undefined;
  /** End any running session and start this one instead. */
  replaceExisting?: boolean | undefined;
  onBack?: () => void;
};

export const Timer = ({
  focus,
  shortBreak,
  longBreak,
  tag,
  description,
  taskId,
  initialSecondsRemaining,
  initialMode = "work",
  initialPomodoroCount = 0,
  replaceExisting = false,
  onBack,
}: TimerProps) => {
  const {
    secondsRemaining,
    progress,
    isPaused,
    mode,
    pomodoroCount,
    tag: liveTag,
    description: liveDescription,
    taskId: liveTaskId,
    isMuted,
    isAutoTransition,
    togglePause,
    skip,
    restart,
    toggleMute,
    toggleAutoTransition,
    switchTask,
    todayStats,
    error,
  } = usePomodoroSession({
    focus,
    shortBreak,
    longBreak,
    tag,
    description,
    taskId,
    initialSecondsRemaining,
    initialMode,
    initialPomodoroCount,
    replaceExisting,
  });

  const { isHelpOpen, toggleHelp } = useHelp();

  const [goalDisplayMode, setGoalDisplayMode] = useState<GoalDisplayMode>(
    () =>
      (config.get("goalDisplayMode") as GoalDisplayMode | undefined) ??
      "sessions",
  );
  const [doneTaskId, setDoneTaskId] = useState<string | null>(null);

  const storedTasks = config.get("tasks") ?? [];
  const activeTask = liveTaskId
    ? storedTasks.find((t) => t.id === liveTaskId)
    : undefined;
  const hasPendingTask = Boolean(activeTask && !activeTask.done);
  const isTaskDone = Boolean(
    liveTaskId && (activeTask?.done || doneTaskId === liveTaskId),
  );

  const markTaskDone = () => {
    if (!activeTask || activeTask.done) return;
    config.set(
      "tasks",
      setTaskDone(config.get("tasks") ?? [], activeTask.id, true),
    );
    setDoneTaskId(activeTask.id);
  };

  const dropLinkedTask = () => {
    if (!activeTask) return;
    config.set("tasks", deleteTask(config.get("tasks") ?? [], activeTask.id));
    switchTask({
      taskId: undefined,
      tag: liveTag,
      description: undefined,
    });
    setDoneTaskId(null);
  };

  const toggleGoalDisplay = () => {
    setGoalDisplayMode((prev) => {
      const next =
        prev === "sessions"
          ? "time"
          : prev === "time"
            ? "both"
            : prev === "both"
              ? "hidden"
              : "sessions";
      config.set("goalDisplayMode", next);
      return next;
    });
  };

  useInput((input, key) => {
    if (isHelpOpen) return;
    if (input === "h") {
      toggleHelp();
      return;
    }
    if (input === "p") togglePause();
    if (input === "r") restart();
    if (input === "s") skip();
    if (input === "m") toggleMute();
    if (input === "a") toggleAutoTransition();
    if (input === "g") toggleGoalDisplay();
    if (input === "d" && hasPendingTask) markTaskDone();
    if (input === "x" && hasPendingTask) dropLinkedTask();
    if (key.escape && onBack) onBack();
  });

  const controls = [
    {
      key: "p",
      label: isPaused ? "resume" : "pause",
      description: "Pauses or resumes the current timer",
    },
    {
      key: "r",
      label: "restart",
      description: "Restarts the current timer from the beginning",
    },
    {
      key: "s",
      label: "skip",
      description: "Skips the current session and moves to the next one",
    },
    ...(hasPendingTask
      ? [
          {
            key: "d",
            label: "done",
            description:
              "Marks the linked task done without stopping the timer",
          },
          {
            key: "x",
            label: "drop task",
            description: "Removes the linked task from Todo and unlinks it",
          },
        ]
      : []),
    {
      key: "a",
      label: isAutoTransition ? "auto" : "manual",
      description: "Toggles automatic or manual transitions between sessions",
    },
    {
      key: "m",
      label: isMuted ? "unmute" : "mute",
      description: "Mutes or unmutes sound and desktop notifications",
    },
    {
      key: "g",
      label: "goal view",
      description: "Cycles how the daily goal is displayed",
    },
    {
      key: "esc",
      label: "menu",
      description:
        "Safely pauses the session and returns to the previous screen",
    },
    HELP_CONTROL,
  ];

  return (
    <Box flexDirection="column" gap={1} padding={1}>
      {error ? (
        // The clock could not be claimed - an unsafe socket directory, most
        // likely. Saying so beats showing a countdown that will never move.
        <Text color="red">{error}</Text>
      ) : null}
      {isHelpOpen ? (
        <HelpOverlay controls={controls} />
      ) : (
        <ProgressBar
          secondsRemaining={secondsRemaining}
          progress={progress}
          mode={mode}
          pomodoroCount={pomodoroCount}
          dailyCompletedCount={todayStats.completedPomodoros}
          dailyFocusSeconds={todayStats.totalFocusSeconds}
          goalDisplayMode={goalDisplayMode}
          isPaused={isPaused}
          isMuted={isMuted}
          tag={liveTag}
          description={liveDescription}
          isTaskLinked={Boolean(liveTaskId)}
          taskProgress={
            activeTask ? formatTaskProgress(activeTask) || undefined : undefined
          }
          isTaskDone={isTaskDone}
        />
      )}
      <FooterBar controls={controls} />
    </Box>
  );
};
