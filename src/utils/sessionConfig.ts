import type { Session } from "@types";
import { FOCUS_TIME, SHORT_BREAK_TIME, LONG_BREAK_TIME } from "./constants";

export type SessionDurationOverrides = {
  focus?: number | undefined;
  shortBreak?: number | undefined;
  longBreak?: number | undefined;
};

export type ResolvedSessionDurations = {
  focus: number;
  shortBreak: number;
  longBreak: number;
};

/**
 * Guard phase durations at entry boundaries so `0`, `NaN`, or negative values
 * never produce an infinite zero-tick completion loop.
 */
export const positiveMinutes = (
  value: number | undefined,
  fallback: number,
): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;

export const hasResumableSession = (
  session: Partial<Session> | undefined,
): session is Session =>
  Boolean(
    session &&
    (typeof session.focus === "number" || typeof session.time === "number"),
  );

/**
 * Resolve `[focus, shortBreak, longBreak]` minutes consistently across CLI
 * parsing, detached/task starts, resume, and Session construction.
 *
 * When `shortBreak` is explicitly overridden without `longBreak`, `longBreak`
 * scales to `3 * shortBreak` before falling back to any stored session.
 */
export const resolveSessionDurations = (
  overrides: SessionDurationOverrides = {},
  stored?: Partial<Session>,
): ResolvedSessionDurations => {
  const storedFocus = stored?.focus ?? stored?.time;
  const focus = positiveMinutes(overrides.focus ?? storedFocus, FOCUS_TIME);
  const shortBreak = positiveMinutes(
    overrides.shortBreak ?? stored?.shortBreak,
    SHORT_BREAK_TIME,
  );
  const rawLongBreak =
    overrides.longBreak ??
    (overrides.shortBreak !== undefined ? shortBreak * 3 : stored?.longBreak);
  const longBreak = positiveMinutes(rawLongBreak, LONG_BREAK_TIME);

  return { focus, shortBreak, longBreak };
};
