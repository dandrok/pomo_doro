#!/usr/bin/env node
import React from "react";
import { render } from "ink";
import {
  parseCliArgs,
  config,
  HEADLESS_VERB,
  APP_VERSION,
  FOCUS_TIME,
  SHORT_BREAK_TIME,
  LONG_BREAK_TIME,
} from "@utils";
import {
  runHeadless,
  startDetached,
  runControlCommand,
  runAddTaskCommand,
  runTodoCommand,
  runDoneTaskCommand,
  runUpdateCommand,
  resolveTaskByIndex,
  isCommand,
} from "./core";
import { runApp } from "./terminal";
import { App } from "./app";

const HELP = `
Pomo Doro - CLI Pomodoro Timer

Usage:
  pomo [options]            Open the terminal UI
  pomo <command> [options]

Commands:
  start                       Start a pomodoro with no terminal attached
  add "<title>"               Add a task to your Todo list
  todo                        List tasks in your Todo list
  done <number>               Mark a numbered task done
  status                      Print the current session
  pause | resume | toggle     Control the running session
  skip                        Skip to the next phase
  reset                       Restart the current phase
  stop                        End the running session
  update                      Update Pomo Doro to the latest version
  version                     Print the version details

Options:
  -w, --work <minutes>        Set custom focus session duration
  -b, --break <minutes>       Set custom short break duration
  -l, --long-break <minutes>  Set custom long break duration (defaults to 3x short break)
  -t, --tag <string>          Set the tag/category name
  -d, --description <string>  Set an optional description for the session
      --task <number>         Link session to task # from your Todo list
  -g, --goal <number>         Set your daily Pomodoro goal
      --json                  Print machine-readable state (with a command)
  -v, --version               Print the version number
  -h, --help                  Show help details

The terminal UI and the Omarchy bar widget drive the same session: whichever
starts first owns the clock, and everything else attaches to it.
`;

const main = async (): Promise<void> => {
  const {
    help,
    version,
    verb,
    json,
    goal,
    taskIndex,
    addTask,
    sessionConfig,
    overrides,
  } = parseCliArgs(process.argv.slice(2));

  if (help) {
    console.log(HELP);
    process.exit(0);
  }

  if (version || verb === "version") {
    if (json) {
      console.log(JSON.stringify({ version: APP_VERSION }));
    } else {
      console.log(`pomo ${APP_VERSION}`);
    }
    process.exit(0);
  }

  if (goal !== undefined) {
    config.set("dailyGoal", goal);
  }

  if (verb === "add" && addTask) {
    process.exit(runAddTaskCommand(addTask, json ?? false));
  }

  if (verb === "todo") {
    process.exit(runTodoCommand(json ?? false));
  }

  if (verb === "done" && taskIndex !== undefined) {
    process.exit(runDoneTaskCommand(taskIndex, json ?? false));
  }

  if (verb === "update") {
    process.exit(await runUpdateCommand(json ?? false));
  }

  if (verb === HEADLESS_VERB) {
    // Never returns: this process becomes the session owner.
    await runHeadless(overrides ?? {});
    return;
  }

  if (verb === "start") {
    const resolvedOverrides = { ...(overrides ?? {}) };
    if (taskIndex !== undefined) {
      const task = resolveTaskByIndex(taskIndex);
      resolvedOverrides.taskId = task.id;
      resolvedOverrides.tag ??= task.tag;
      resolvedOverrides.description ??= task.title;
    }
    process.exit(await startDetached(resolvedOverrides));
  }

  if (verb !== undefined && isCommand(verb)) {
    process.exit(await runControlCommand(verb, json ?? false));
  }

  let initialSessionConfig = sessionConfig;
  if (taskIndex !== undefined) {
    const task = resolveTaskByIndex(taskIndex);
    const last = config.get("activeSession");
    initialSessionConfig = sessionConfig
      ? {
          ...sessionConfig,
          taskId: task.id,
          tag: sessionConfig.tag ?? task.tag,
          description: sessionConfig.description ?? task.title,
        }
      : {
          focus: overrides?.focus ?? last?.focus ?? FOCUS_TIME,
          shortBreak:
            overrides?.shortBreak ?? last?.shortBreak ?? SHORT_BREAK_TIME,
          longBreak:
            overrides?.longBreak ??
            (overrides?.shortBreak
              ? overrides.shortBreak * 3
              : (last?.longBreak ?? LONG_BREAK_TIME)),
          tag: overrides?.tag ?? task.tag,
          description: overrides?.description ?? task.title,
          taskId: task.id,
        };
  }

  await runApp(() =>
    render(<App initialSessionConfig={initialSessionConfig} />, {
      alternateScreen: true,
    }),
  );
};

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Error: ${message}`);
  console.error("Run 'pomo --help' to see valid options.");
  process.exit(1);
});
