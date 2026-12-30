import type { Mode } from "@types";
import { IS_TEST_MODE, ONE_MINUTE } from "./constants";

export const padStr = (num: number): string => String(num).padStart(2, "0");

/** Current UTC calendar date (or the given Date's UTC date) as YYYY-MM-DD. */
export const getTodayDate = (now: Date = new Date()): string =>
  now.toISOString().split("T")[0]!;

/** Format a countdown duration in seconds as `MM:SS`. */
export const formatClock = (seconds: number): string => {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  return `${padStr(Math.floor(wholeSeconds / ONE_MINUTE))}:${padStr(wholeSeconds % ONE_MINUTE)}`;
};

export const formatTime = (seconds: number): string => {
  if (seconds < 60) return `${seconds}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

/** Format a goal duration compactly (omits `0m` on whole hours; seconds in test mode). */
export const formatGoalTime = (seconds: number): string => {
  if (IS_TEST_MODE) return `${seconds}s`;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
};

export const getGoalMultiplier = (): number => (IS_TEST_MODE ? 1 : 3600);

export const getNextSessionType = (
  currentMode: Mode,
  pomodoroCount: number,
): Mode => {
  if (currentMode !== "work") {
    return "work";
  }

  // After every 4th pomodoro, take a long break
  const completedPomodoros = pomodoroCount + 1;
  return completedPomodoros % 4 === 0 ? "longBreak" : "shortBreak";
};
