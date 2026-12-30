import { describe, it, expect } from "vitest";
import {
  positiveMinutes,
  hasResumableSession,
  resolveSessionDurations,
} from "./sessionConfig";
import { FOCUS_TIME, SHORT_BREAK_TIME, LONG_BREAK_TIME } from "./constants";

describe("sessionConfig", () => {
  it("rejects zero, negative, and non-finite durations with fallback", () => {
    expect(positiveMinutes(0, 25)).toBe(25);
    expect(positiveMinutes(-5, 25)).toBe(25);
    expect(positiveMinutes(Number.NaN, 25)).toBe(25);
    expect(positiveMinutes(Number.POSITIVE_INFINITY, 25)).toBe(25);
    expect(positiveMinutes(12.5, 25)).toBe(12.5);
  });

  it("scales longBreak to 3x shortBreak when shortBreak is overridden even with a stored session", () => {
    const resolved = resolveSessionDurations(
      { shortBreak: 10 },
      { focus: 50, shortBreak: 7, longBreak: 99 },
    );

    expect(resolved).toEqual({
      focus: 50,
      shortBreak: 10,
      longBreak: 30,
    });
  });

  it("falls back to legacy stored `time` and guards corrupt zero values in stored sessions", () => {
    expect(hasResumableSession(undefined)).toBe(false);
    expect(hasResumableSession({ time: 30 })).toBe(true);

    const resolved = resolveSessionDurations(
      {},
      { time: 30, focus: 0, shortBreak: -1, longBreak: 20 },
    );
    expect(resolved).toEqual({
      focus: FOCUS_TIME,
      shortBreak: SHORT_BREAK_TIME,
      longBreak: 20,
    });

    const legacyOnly = resolveSessionDurations({}, { time: 40 });
    expect(legacyOnly).toEqual({
      focus: 40,
      shortBreak: SHORT_BREAK_TIME,
      longBreak: LONG_BREAK_TIME,
    });

    const storedWithoutLongBreak = resolveSessionDurations(
      {},
      { focus: 25, shortBreak: 10 },
    );
    expect(storedWithoutLongBreak).toEqual({
      focus: 25,
      shortBreak: 10,
      longBreak: LONG_BREAK_TIME,
    });
  });
});
