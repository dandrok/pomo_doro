// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());
const mockedShouldCheck = vi.hoisted(() => vi.fn(() => true));
const mockedFetchLatest = vi.hoisted(() =>
  vi.fn<() => Promise<string | null>>(async () => null),
);
const mockedSet = vi.hoisted(() =>
  vi.fn((key: string, value: unknown) => {
    store.set(key, value);
  }),
);

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: mockedSet,
    delete: (key: string) => store.delete(key),
  },
}));

vi.mock("../utils/updateCheck", async () => {
  const actual = await vi.importActual<typeof import("../utils/updateCheck")>(
    "../utils/updateCheck",
  );
  return {
    ...actual,
    shouldCheckForUpdates: mockedShouldCheck,
    fetchLatestVersion: mockedFetchLatest,
  };
});

const { useUpdateCheck } = await import("./useUpdateCheck");

describe("useUpdateCheck", () => {
  beforeEach(() => {
    store.clear();
    mockedShouldCheck.mockReset().mockReturnValue(true);
    mockedFetchLatest.mockReset().mockResolvedValue(null);
    mockedSet.mockReset().mockImplementation((key: string, value: unknown) => {
      store.set(key, value);
    });
  });

  it("returns null and skips background refresh when checks are disabled", () => {
    mockedShouldCheck.mockReturnValue(false);
    store.set("updateCheck", {
      lastCheckedAt: Date.now(),
      latestVersion: "99.0.0",
    });

    const { result } = renderHook(() => useUpdateCheck());

    expect(result.current).toBeNull();
    expect(mockedFetchLatest).not.toHaveBeenCalled();
  });

  it("exposes cached update immediately without fetching while fresh", () => {
    store.set("updateCheck", {
      lastCheckedAt: Date.now(),
      latestVersion: "99.0.0",
    });

    const { result } = renderHook(() => useUpdateCheck());

    expect(result.current?.latestVersion).toBe("99.0.0");
    expect(mockedFetchLatest).not.toHaveBeenCalled();
  });

  it("refreshes asynchronously when cache is stale and updates state", async () => {
    mockedFetchLatest.mockResolvedValueOnce("99.1.0");

    const { result } = renderHook(() => useUpdateCheck());

    expect(result.current).toBeNull();

    await waitFor(() => {
      expect(result.current?.latestVersion).toBe("99.1.0");
    });
    expect(store.get("updateCheck")).toMatchObject({
      latestVersion: "99.1.0",
    });
  });

  it("swallows cache write rejections without crashing the hook", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      mockedFetchLatest.mockResolvedValueOnce("99.1.0");
      mockedSet.mockImplementationOnce(() => {
        throw new Error("EROFS: read-only file system");
      });

      const { result } = renderHook(() => useUpdateCheck());

      await waitFor(() => {
        expect(mockedSet).toHaveBeenCalledTimes(1);
      });
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(unhandled).not.toHaveBeenCalled();
      expect(result.current).toBeNull();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
