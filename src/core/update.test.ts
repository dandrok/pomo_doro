import { describe, it, expect, vi, beforeEach } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
    path: "/tmp/pomo-update-test/config.json",
  },
  configDir: "/tmp/pomo-update-test",
  statusFile: "/tmp/pomo-update-test/current.txt",
  stateFile: "/tmp/pomo-update-test/state.json",
  socketPath: "/tmp/pomo-update-test/s.sock",
}));

const { runUpdateCommand } = await import("./update");

describe("runUpdateCommand", () => {
  beforeEach(() => {
    store.clear();
    vi.restoreAllMocks();
  });

  it("refuses to update while a pomodoro session is running", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const runInstaller = vi.fn(() => 0);

    const code = await runUpdateCommand(false, {
      probe: async () => true,
      runInstaller,
    });

    expect(code).toBe(1);
    expect(runInstaller).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledWith(
      expect.stringContaining('Stop it with "pomo stop"'),
    );
  });

  it("aborts before installing if a session starts during the registry check", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const runInstaller = vi.fn(() => 0);
    const probe = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    const code = await runUpdateCommand(false, {
      currentVersion: "1.19.0",
      probe,
      fetchLatest: async () => "1.20.0",
      detectMethod: () => ({
        kind: "npm",
        command: "npm",
        args: ["install", "-g", "pomo-doro-tui@latest"],
        displayCommand: "npm install -g pomo-doro-tui@latest",
      }),
      runInstaller,
    });

    expect(code).toBe(1);
    expect(probe).toHaveBeenCalledTimes(2);
    expect(runInstaller).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledWith(
      expect.stringContaining('Stop it with "pomo stop"'),
    );
  });

  it("returns non-zero when npm registry cannot be reached", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const code = await runUpdateCommand(false, {
      probe: async () => false,
      fetchLatest: async () => null,
    });

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledWith(
      expect.stringContaining("Could not check for updates"),
    );
  });

  it("exits 0 without running installer when already up to date", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const runInstaller = vi.fn(() => 0);

    const code = await runUpdateCommand(false, {
      currentVersion: "1.19.0",
      probe: async () => false,
      fetchLatest: async () => "1.19.0",
      runInstaller,
      now: () => 12345,
    });

    expect(code).toBe(0);
    expect(runInstaller).not.toHaveBeenCalled();
    expect(store.get("updateCheck")).toEqual({
      lastCheckedAt: 12345,
      latestVersion: "1.19.0",
    });
    expect(logSpy).toHaveBeenCalledWith(
      "pomo is already up to date (v1.19.0).",
    );
  });

  it("prints upgrade instructions instead of self-mutating for external managers", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const runInstaller = vi.fn(() => 0);

    const code = await runUpdateCommand(false, {
      currentVersion: "1.19.0",
      probe: async () => false,
      fetchLatest: async () => "1.20.0",
      detectMethod: () => ({
        kind: "homebrew",
        displayCommand: "brew upgrade pomo-doro-tui",
      }),
      runInstaller,
    });

    expect(code).toBe(0);
    expect(runInstaller).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith("Run: brew upgrade pomo-doro-tui");
  });

  it("runs the detected JS package manager when an update is available", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const runInstaller = vi.fn(() => 0);

    const code = await runUpdateCommand(false, {
      currentVersion: "1.19.0",
      probe: async () => false,
      fetchLatest: async () => "1.20.0",
      detectMethod: () => ({
        kind: "npm",
        command: "npm",
        args: ["install", "-g", "pomo-doro-tui@latest"],
        displayCommand: "npm install -g pomo-doro-tui@latest",
      }),
      runInstaller,
    });

    expect(code).toBe(0);
    expect(runInstaller).toHaveBeenCalledWith("npm", [
      "install",
      "-g",
      "pomo-doro-tui@latest",
    ]);
    expect(logSpy).toHaveBeenCalledWith("Updated pomo-doro-tui to v1.20.0.");
  });

  it("propagates installer failure exit codes with a manual fallback hint", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const code = await runUpdateCommand(false, {
      currentVersion: "1.19.0",
      probe: async () => false,
      fetchLatest: async () => "1.20.0",
      detectMethod: () => ({
        kind: "npm",
        command: "npm",
        args: ["install", "-g", "pomo-doro-tui@latest"],
        displayCommand: "npm install -g pomo-doro-tui@latest",
      }),
      runInstaller: () => 243,
    });

    expect(code).toBe(243);
    expect(errSpy).toHaveBeenCalledWith(
      expect.stringContaining("npm install -g pomo-doro-tui@latest"),
    );
  });

  it("prints JSON status without mutating when --json is passed", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const runInstaller = vi.fn(() => 0);

    const code = await runUpdateCommand(true, {
      currentVersion: "1.19.0",
      fetchLatest: async () => "1.20.0",
      detectMethod: () => ({
        kind: "npm",
        command: "npm",
        args: ["install", "-g", "pomo-doro-tui@latest"],
        displayCommand: "npm install -g pomo-doro-tui@latest",
      }),
      runInstaller,
    });

    expect(code).toBe(0);
    expect(runInstaller).not.toHaveBeenCalled();
    expect(store.has("updateCheck")).toBe(false);
    expect(JSON.parse(String(logSpy.mock.calls[0]?.[0]))).toEqual({
      currentVersion: "1.19.0",
      latestVersion: "1.20.0",
      updateAvailable: true,
      installMethod: "npm",
      upgradeCommand: "npm install -g pomo-doro-tui@latest",
    });
  });
});
