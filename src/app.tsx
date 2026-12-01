import { useEffect, useState } from "react";
import { useApp, useInput } from "ink";
import { Timer, Router } from "@screens";
import { useUpdateCheck } from "@hooks";
import {
  PRESETS,
  FOCUS_TIME,
  SHORT_BREAK_TIME,
  LONG_BREAK_TIME,
  config,
} from "@utils";
import { readState } from "./core";
import type { MenuItems, Screen, Task, TimeSelectItem } from "@types";

type AppProps = {
  initialSessionConfig?:
    | {
        focus: number;
        shortBreak: number;
        longBreak: number;
        tag?: string | undefined;
        description?: string | undefined;
        taskId?: string | undefined;
      }
    | undefined;
};

const positiveMinutes = (
  value: number | undefined,
  fallback: number,
): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;

const defaultDurations = () => {
  const last = config.get("activeSession");
  return {
    focus: positiveMinutes(last?.focus, FOCUS_TIME),
    shortBreak: positiveMinutes(last?.shortBreak, SHORT_BREAK_TIME),
    longBreak: positiveMinutes(last?.longBreak, LONG_BREAK_TIME),
  };
};

export const App = ({ initialSessionConfig }: AppProps) => {
  const [screen, setScreen] = useState<Screen>("menu");
  const [sessionConfig, setSessionConfig] = useState<{
    focus: number;
    shortBreak: number;
    longBreak: number;
    tag?: string | undefined;
    description?: string | undefined;
    taskId?: string | undefined;
  } | null>(initialSessionConfig ?? null);

  const [pendingSessionConfig, setPendingSessionConfig] = useState<{
    focus: number;
    shortBreak: number;
    longBreak: number;
  } | null>(null);
  const [timerReturnScreen, setTimerReturnScreen] = useState<Screen>("menu");

  // A session started elsewhere - another terminal, or the Omarchy bar widget -
  // is what you almost certainly opened the app to look at, so go straight to
  // it rather than making you find it through the menu.
  const [liveSession, setLiveSession] = useState(() => {
    if (initialSessionConfig) return null;
    const state = readState();
    return state?.running ? state : null;
  });

  const { exit } = useApp();
  const updateInfo = useUpdateCheck();

  useEffect(() => {
    if (screen === "exit") {
      exit();
    }
  }, [screen, exit]);

  useInput((input, key) => {
    // If timer is running or in task-setup/wizard/todo where typing is active, let them handle keys
    if (
      sessionConfig !== null ||
      screen === "resume" ||
      screen === "todo" ||
      screen === "task-setup" ||
      screen === "custom-wizard"
    ) {
      return;
    }

    if (screen === "time-select") {
      if (key.escape) {
        setScreen("menu");
      }
    }
  });

  const startHandleSelect = (item: MenuItems) => setScreen(item.value);

  const timeHandlerSelect = (item: TimeSelectItem) => {
    if (item.value === "custom") {
      setTimerReturnScreen("menu");
      setScreen("custom-wizard");
    } else {
      const match = item.value.match(/^preset_([\d.]+)$/);
      if (match) {
        const focusVal = parseFloat(match[1]!);
        const preset = PRESETS.find((p) => p.focus === focusVal);
        if (preset) {
          setTimerReturnScreen("menu");
          setPendingSessionConfig({
            focus: preset.focus,
            shortBreak: preset.shortBreak,
            longBreak: preset.longBreak,
          });
          setScreen("task-setup");
        }
      }
    }
  };

  const onSessionSetupStart = (
    focus: number,
    shortBreak: number,
    longBreak: number,
    tag: string,
    description: string,
    taskId?: string | undefined,
  ) => {
    setSessionConfig({
      focus,
      shortBreak,
      longBreak,
      tag,
      description,
      taskId,
    });
    setPendingSessionConfig(null);
  };

  const onSessionSetupCancel = () => {
    setPendingSessionConfig(null);
    setScreen("time-select");
  };

  const onStartTask = (task: Task) => {
    const durations = defaultDurations();
    setTimerReturnScreen("todo");
    setSessionConfig({
      ...durations,
      tag: task.tag,
      description: task.title,
      taskId: task.id,
    });
  };

  if (liveSession !== null) {
    return (
      <Timer
        focus={liveSession.focus}
        shortBreak={liveSession.shortBreak}
        longBreak={liveSession.longBreak}
        tag={liveSession.tag}
        description={liveSession.description}
        taskId={liveSession.taskId}
        initialMode={liveSession.mode}
        initialSecondsRemaining={liveSession.secondsRemaining}
        initialPomodoroCount={liveSession.pomodoroCount}
        updateInfo={updateInfo}
        onBack={() => {
          // Leaving the screen detaches this view; the session keeps running.
          setLiveSession(null);
          setScreen("menu");
        }}
      />
    );
  }

  if (sessionConfig !== null) {
    return (
      <Timer
        focus={sessionConfig.focus}
        shortBreak={sessionConfig.shortBreak}
        longBreak={sessionConfig.longBreak}
        // These durations were just chosen, so they take over from anything
        // already running rather than attaching to it.
        replaceExisting
        tag={sessionConfig.tag}
        description={sessionConfig.description}
        taskId={sessionConfig.taskId}
        initialPomodoroCount={0}
        updateInfo={updateInfo}
        onBack={() => {
          setSessionConfig(null);
          setScreen(timerReturnScreen);
        }}
      />
    );
  }

  return (
    <Router
      screen={screen}
      setScreen={setScreen}
      pendingSessionConfig={pendingSessionConfig}
      onSessionSetupStart={onSessionSetupStart}
      onSessionSetupCancel={onSessionSetupCancel}
      onStartTask={onStartTask}
      startHandleSelect={startHandleSelect}
      timeHandlerSelect={timeHandlerSelect}
      updateInfo={updateInfo}
    />
  );
};
