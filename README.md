# pomo-doro-tui

Terminal Pomodoro timer (`pomo`) built with React, Ink, and TypeScript. Runs an interactive terminal UI or a detached background timer synchronized over a local Unix socket.

[![CI](https://img.shields.io/github/actions/workflow/status/dandrok/pomo_doro/publish.yml?branch=main&label=CI&logo=githubactions&logoColor=white&style=flat-square)](https://github.com/dandrok/pomo_doro/actions/workflows/publish.yml)
[![npm](https://img.shields.io/npm/v/pomo-doro-tui?label=npm&logo=npm&logoColor=white&style=flat-square)](https://www.npmjs.com/package/pomo-doro-tui)
[![license](https://img.shields.io/github/license/dandrok/pomo_doro?label=license&style=flat-square)](./LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/node-%E2%89%A522-5FA04E?logo=nodedotjs&logoColor=white&style=flat-square)](https://nodejs.org)

![Pomo Doro terminal UI walkthrough](https://raw.githubusercontent.com/dandrok/pomo_doro/main/assets/demo.gif)

## What it does

- Runs an interactive countdown TUI (`pomo`) or a detached background process (`pomo start`) backed by a single owner socket, so multiple views and status bars never double-count time.
- Tracks daily pomodoro goals, focus hours, tag breakdowns, and a 15-week activity heatmap locally via `conf`.
- Supports opt-in daily tasks (`pomo add`, `pomo todo`, `pomo done`, `--task`) and custom presets, themes, and clock fonts.
- Requires **Node.js 22 or newer** (not a standalone native binary).

## Install

```bash
npm install -g pomo-doro-tui
pomo
```

<details>
<summary>Alternative install methods (npx and from source)</summary>

Run without installing globally (note that `npx` cold starts take several seconds):

```bash
npx pomo-doro-tui
```

Run from source:

```bash
git clone https://github.com/dandrok/pomo_doro.git
cd pomo_doro
npm install
npm run dev
```

</details>

## Quick start

```bash
pomo -w 50 -b 10                           # Start a 50m focus / 10m break TUI session
pomo start -w 25 -t Coding -d "Auth fix"   # Start a detached background session
pomo status                                # Print current session state
pomo update                                # Check npm and upgrade to the latest version
```

> [!NOTE]
> When launching the TUI without a command, `--work` (`-w`) is required if you pass custom break durations, tags, or descriptions (unless you use `--task <number>`). Subcommands like `pomo start` and `pomo add` do not require `--work`.

## CLI reference

### Commands

| Command                              | Description                                         |
| :----------------------------------- | :-------------------------------------------------- |
| `pomo [options]`                     | Open the terminal UI                                |
| `pomo start [-w -b -l -t -d --task]` | Start a detached session with no terminal attached  |
| `pomo add "<title>" [-t <tag>]`      | Add a task to your Todo list                        |
| `pomo todo [--json]`                 | List tasks in your Todo list                        |
| `pomo done <number> [--json]`        | Mark a numbered task done                           |
| `pomo status [--json]`               | Print the current session state                     |
| `pomo pause \| resume \| toggle`     | Control the running session                         |
| `pomo skip \| reset \| stop`         | Skip phase, restart phase, or end the session       |
| `pomo update [--json]`               | Check npm and upgrade using your JS package manager |
| `pomo version [--json]`              | Print the installed version                         |

### Options

| Flag                     | Short | Description                                               |
| :----------------------- | :---- | :-------------------------------------------------------- |
| `--work <minutes>`       | `-w`  | Custom focus duration in minutes                          |
| `--break <minutes>`      | `-b`  | Custom short break duration in minutes                    |
| `--long-break <minutes>` | `-l`  | Custom long break duration (defaults to `3x` short break) |
| `--tag <string>`         | `-t`  | Category tag name                                         |
| `--description <string>` | `-d`  | Optional session description                              |
| `--task <number>`        |       | Link session to task `#` from `pomo todo`                 |
| `--goal <number>`        | `-g`  | Set daily pomodoro goal                                   |
| `--json`                 |       | Print machine-readable JSON output                        |
| `--version`              | `-v`  | Print version number                                      |
| `--help`                 | `-h`  | Show help details                                         |

### Keyboard controls

| Key       | Action                                                    |
| :-------- | :-------------------------------------------------------- |
| `p`       | Pause or resume                                           |
| `a`       | Toggle automatic or manual transitions between phases     |
| `r`       | Restart current phase                                     |
| `s`       | Skip current phase                                        |
| `d` / `x` | Mark linked task done (`d`) or drop and unlink it (`x`)   |
| `m`       | Mute or unmute sound and desktop notifications            |
| `g`       | Cycle daily goal display mode                             |
| `h`       | Open or close the contextual help overlay                 |
| `Esc`     | Return to menu (pauses active timer if owned by this TUI) |

<details>
<summary>Todo list, Session Setup, and text editing shortcuts</summary>

- **Todo screen:** `Up`/`Down` navigate, `Enter` start selected task (or add when empty), `a` add task, `Space` toggle done, `x` delete.
- **Session Setup / Settings:** `Up`/`Down` switch fields, `Left`/`Right` adjust durations or cycle tags, `Tab` cycle concrete tags from `[Custom...]`, `Enter` advance or start.
- **Text inputs:** `Left`/`Right`/`Home`/`End` move cursor, `Ctrl+Left`/`Ctrl+Right` jump by word, `Shift+Arrow` / `Ctrl+Shift+Arrow` extend selection, `Ctrl+A` select all.

</details>

## Status bar integrations

One process owns the clock at a time by binding `$XDG_RUNTIME_DIR/pomo-doro/control.sock` (falling back to a uid-scoped directory in temp storage). Every tick atomically updates two files alongside your config directory (on Linux, `~/.config/pomo-doro-nodejs/`):

- `~/.config/pomo-doro-nodejs/current.txt`: one-line status (`◈ 24:59`)
- `~/.config/pomo-doro-nodejs/state.json`: full session state JSON (`running`, `paused`, `mode`, `secondsRemaining`, `progress`, `today`, `history14`, `updatedAt`)

<details>
<summary>Omarchy, tmux, and Starship setup</summary>

- **Omarchy:** [omarchy-pomo-doro](https://github.com/dandrok/omarchy-pomo-doro) renders the live countdown, controls, and 14-day heatmap in the Omarchy bar:

```bash
omarchy plugin add https://github.com/dandrok/omarchy-pomo-doro.git --enable
```

- **tmux (`~/.tmux.conf`):**

```tmux
set -g status-interval 1
set -g status-right "#(cat ~/.config/pomo-doro-nodejs/current.txt || echo '') | %a %Y-%m-%d %H:%M"
```

- **Starship (`~/.config/starship.toml`):**

```toml
[custom.pomodoro]
command = "cat ~/.config/pomo-doro-nodejs/current.txt 2>/dev/null"
when = "test -f ~/.config/pomo-doro-nodejs/current.txt"
```

</details>

## Limits and troubleshooting

- **Linux notifications missing:** Desktop notifications on Linux require `notify-send` (`libnotify`). macOS and Windows use built-in OS tools.
- **Status bar scripts cannot find `pomo`:** Bar widgets often launch without interactive shell `PATH` managers (`nvm`, `fnm`, `mise`). Symlink `pomo` onto system `PATH` or reference its absolute binary path in your bar script.
- **`pomo update` refuses to run:** It stops if a background session is active (`pomo stop` first) or if `pomo` is run via `npx`, Homebrew, Nix, or a local `npm link` checkout, printing the matching upgrade command instead.
- **Disable update checks:** Set `NO_UPDATE_NOTIFIER=1` or `POMO_NO_UPDATE_CHECK=1`.

## Development

```bash
npm run dev       # Run in development mode (tsx)
npm run dev:test  # Run with short timers and an isolated test config
npm test          # Run Vitest unit tests
npm run check     # Run tsc --noEmit, eslint, and prettier --check
npm run build     # Bundle ESM executable to dist/cli.js
```

<details>
<summary>Project structure and release workflow</summary>

```text
src/
├── cli.tsx              CLI entry point and argument dispatch
├── app.tsx              Top-level TUI state and screen routing
├── types.ts             Shared TypeScript types (@types)
├── core/                Headless timer daemon, IPC socket, state writer, and updater
│   ├── session.ts         Countdown loop, phase transitions, history, notifications
│   ├── server.ts          Control socket ownership and command handling
│   ├── client.ts          Liveness probe and one-shot client commands
│   ├── state.ts           Atomic state.json writer
│   ├── sessionCommands.ts Headless start and session control verbs
│   ├── taskCommands.ts    CLI task add, todo, and done commands
│   └── update.ts          `pomo update` runner
├── terminal/              Terminal lifecycle and POSIX signal cleanup
├── components/
│   ├── screens/           MainMenu, Todo, TimeSelect, SessionSetup, Timer, History, Settings, About, Resume, Router
│   └── ui/                Layout, ProgressBar, UpdateBanner, HelpOverlay, FooterBar, TaskRow, TaskForm, TextInput, ...
├── hooks/                 useHistory, usePomodoroSession, useTimerScreen, useTasks, useUpdateCheck, ...
└── utils/                 config, constants, helpers, sessionConfig, historyLogic, notifications, tags, taskLogic, textEditor, updateCheck, cliParser
```

CI ([publish.yml](.github/workflows/publish.yml)) runs `typecheck` and `test` on `main` pushes and PRs. Merging a release PR tags `v*` and publishes to npm with OIDC provenance.

</details>

## License

[MIT](./LICENSE) © 2026 dandrok
