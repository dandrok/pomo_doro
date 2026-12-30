// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useHistory } from "./useHistory";
import { config } from "../utils/config";

vi.mock("../utils/config", () => ({
  config: {
    get: vi.fn(),
    set: vi.fn(),
  },
}));

vi.mock("../utils/constants", async () => {
  const actual =
    await vi.importActual<typeof import("../utils/constants")>(
      "../utils/constants",
    );
  return {
    ...actual,
    IS_TEST_MODE: false,
  };
});

describe("useHistory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads saved history and computes aggregate totals without writing back", () => {
    const mockData = [
      { date: "2026-05-15", totalFocusSeconds: 120, completedPomodoros: 1 },
      { date: "2026-05-16", totalFocusSeconds: 60, completedPomodoros: 2 },
    ];
    vi.mocked(config.get).mockReturnValue(mockData);

    const { result, unmount } = renderHook(() => useHistory());

    expect(result.current.history).toEqual(mockData);
    expect(result.current.totals).toEqual({
      totalFocusSeconds: 180,
      totalCompleted: 3,
    });

    unmount();
    expect(config.set).not.toHaveBeenCalled();
  });
});
