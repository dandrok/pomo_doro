import { describe, it, expect } from "vitest";
import {
  padStr,
  getNextSessionType,
  formatTime,
  formatClock,
  formatGoalTime,
  getTodayDate,
  utcMondayWeekdayIndex,
  addUtcDays,
  cycleIndex,
} from "./helpers";

describe("helpers", () => {
  describe("padStr", () => {
    it("should pad single digit numbers with a leading zero", () => {
      expect(padStr(5)).toBe("05");
      expect(padStr(0)).toBe("00");
      expect(padStr(9)).toBe("09");
    });

    it("should not pad double digit numbers", () => {
      expect(padStr(10)).toBe("10");
      expect(padStr(59)).toBe("59");
    });
  });

  describe("formatTime", () => {
    it("should format seconds correctly", () => {
      expect(formatTime(45)).toBe("45s");
      expect(formatTime(60)).toBe("1m");
      expect(formatTime(120)).toBe("2m");
      expect(formatTime(3600)).toBe("1h 0m");
      expect(formatTime(3661)).toBe("1h 1m");
      expect(formatTime(7320)).toBe("2h 2m");
    });
  });

  describe("formatClock & formatGoalTime & getTodayDate", () => {
    it("formats countdown clock as MM:SS", () => {
      expect(formatClock(0)).toBe("00:00");
      expect(formatClock(65)).toBe("01:05");
      expect(formatClock(66.00000000000001)).toBe("01:06");
      expect(formatClock(1500)).toBe("25:00");
    });

    it("formats goal durations in test mode using seconds", () => {
      expect(formatGoalTime(45)).toBe("45s");
    });

    it("extracts UTC YYYY-MM-DD from Date", () => {
      expect(getTodayDate(new Date("2026-12-30T23:45:00Z"))).toBe("2026-12-30");
    });

    it("maps UTC weekdays Monday=0 through Sunday=6 and shifts UTC days across month boundaries", () => {
      expect(utcMondayWeekdayIndex(new Date("2026-12-28T00:00:00Z"))).toBe(0);
      expect(utcMondayWeekdayIndex(new Date("2026-12-27T23:59:59Z"))).toBe(6);
      expect(
        getTodayDate(addUtcDays(new Date("2026-12-30T00:00:00Z"), 3)),
      ).toBe("2027-01-02");
    });

    it("cycles indices cleanly with wraparound and empty-list safety", () => {
      expect(cycleIndex(0, 3, "prev")).toBe(2);
      expect(cycleIndex(2, 3, "next")).toBe(0);
      expect(cycleIndex(0, 0, "prev")).toBe(0);
    });
  });

  describe("getNextSessionType", () => {
    it("should return 'work' if the current mode is a break", () => {
      expect(getNextSessionType("shortBreak", 0)).toBe("work");
      expect(getNextSessionType("longBreak", 3)).toBe("work");
    });

    it("should return 'shortBreak' after a work session if count is not a multiple of 4", () => {
      // pomodoroCount is 0-indexed. 0 means 1st pomodoro is finishing.
      expect(getNextSessionType("work", 0)).toBe("shortBreak"); // 1st finishes
      expect(getNextSessionType("work", 1)).toBe("shortBreak"); // 2nd finishes
      expect(getNextSessionType("work", 2)).toBe("shortBreak"); // 3rd finishes
    });

    it("should return 'longBreak' after every 4th work session", () => {
      expect(getNextSessionType("work", 3)).toBe("longBreak"); // 4th finishes
      expect(getNextSessionType("work", 7)).toBe("longBreak"); // 8th finishes
      expect(getNextSessionType("work", 11)).toBe("longBreak"); // 12th finishes
    });
  });
});
