import { describe, it, expect } from "vitest";
import { parseCliArgs } from "./cliParser";
import { SHORT_BREAK_TIME, LONG_BREAK_TIME } from "./constants";

describe("cliParser", () => {
  it("should return help: true when help flag is present", () => {
    expect(parseCliArgs(["-h"])).toEqual({ help: true });
    expect(parseCliArgs(["--help"])).toEqual({ help: true });
    expect(parseCliArgs(["-w", "25", "--help"])).toEqual({ help: true });
  });

  it("should return help: false and sessionConfig: undefined when no args are passed", () => {
    expect(parseCliArgs([])).toEqual({ help: false, sessionConfig: undefined });
  });

  it("should parse focus/work duration and use default break values", () => {
    expect(parseCliArgs(["-w", "45"])).toEqual({
      help: false,
      sessionConfig: {
        focus: 45,
        shortBreak: SHORT_BREAK_TIME,
        longBreak: LONG_BREAK_TIME,
        tag: undefined,
        description: undefined,
      },
    });
  });

  it("should parse work and short break duration, setting long break to 3x short break", () => {
    expect(parseCliArgs(["--work", "50", "--break", "10"])).toEqual({
      help: false,
      sessionConfig: {
        focus: 50,
        shortBreak: 10,
        longBreak: 30,
        tag: undefined,
        description: undefined,
      },
    });
  });

  it("should parse all flags, including explicit long break, tag and description", () => {
    expect(
      parseCliArgs([
        "-w",
        "50",
        "-b",
        "10",
        "-l",
        "20",
        "-t",
        "refactoring",
        "-d",
        "fixing bugs",
      ]),
    ).toEqual({
      help: false,
      sessionConfig: {
        focus: 50,
        shortBreak: 10,
        longBreak: 20,
        tag: "refactoring",
        description: "fixing bugs",
      },
    });
  });

  it("should throw validation error if custom session configurations are passed without work flag", () => {
    expect(() => parseCliArgs(["-b", "10"])).toThrow(
      "--work option is required when specifying custom session configurations.",
    );
    expect(() => parseCliArgs(["-l", "20"])).toThrow(
      "--work option is required when specifying custom session configurations.",
    );
    expect(() => parseCliArgs(["-t", "coding"])).toThrow(
      "--work option is required when specifying custom session configurations.",
    );
  });

  it("should throw error for invalid numbers or non-positive values", () => {
    expect(() => parseCliArgs(["-w", "-5"])).toThrow();
    expect(() => parseCliArgs(["-w", "abc"])).toThrow(
      "--work must be a positive number.",
    );
    expect(() => parseCliArgs(["-w", "25", "-b", "0"])).toThrow(
      "--break must be a positive number.",
    );
    expect(() => parseCliArgs(["-w", "25", "-l", "-10"])).toThrow();
  });

  it("should parse version flags and command correctly", () => {
    expect(parseCliArgs(["-v"])).toEqual({ help: false, version: true });
    expect(parseCliArgs(["--version"])).toEqual({
      help: false,
      version: true,
    });
    expect(parseCliArgs(["version"])).toEqual({
      help: false,
      verb: "version",
    });
    expect(parseCliArgs(["version", "--json"])).toEqual({
      help: false,
      verb: "version",
      json: true,
    });
    expect(parseCliArgs(["-v", "--json"])).toEqual({
      help: false,
      version: true,
      json: true,
    });
  });

  it("should parse add, todo, and done commands", () => {
    expect(parseCliArgs(["add", "Fix auth race", "-t", "Coding"])).toEqual({
      help: false,
      verb: "add",
      addTask: {
        title: "Fix auth race",
        tag: "Coding",
      },
    });

    expect(parseCliArgs(["todo", "--json"])).toEqual({
      help: false,
      verb: "todo",
      json: true,
    });

    expect(parseCliArgs(["done", "2"])).toEqual({
      help: false,
      verb: "done",
      taskIndex: 2,
    });

    expect(parseCliArgs(["update"])).toEqual({
      help: false,
      verb: "update",
    });

    expect(parseCliArgs(["update", "--json"])).toEqual({
      help: false,
      verb: "update",
      json: true,
    });
  });

  it("should parse --task for TUI and start launches and validate task args", () => {
    expect(parseCliArgs(["--task", "1"])).toEqual({
      help: false,
      taskIndex: 1,
    });

    expect(
      parseCliArgs([
        "--task",
        "1",
        "-b",
        "10",
        "-t",
        "DeepWork",
        "-d",
        "Part 2",
      ]),
    ).toEqual({
      help: false,
      taskIndex: 1,
      overrides: {
        shortBreak: 10,
        longBreak: undefined,
        tag: "DeepWork",
        description: "Part 2",
      },
    });

    expect(parseCliArgs(["start", "--task", "2", "-w", "45"])).toEqual({
      help: false,
      verb: "start",
      taskIndex: 2,
      overrides: {
        focus: 45,
        shortBreak: undefined,
        longBreak: undefined,
        tag: undefined,
        description: undefined,
      },
    });

    expect(() => parseCliArgs(["add"])).toThrow("Task title is required.");
    expect(() => parseCliArgs(["done"])).toThrow("Task number is required.");
    expect(() => parseCliArgs(["--task", "0"])).toThrow(
      "--task must be a positive integer.",
    );
  });
});
