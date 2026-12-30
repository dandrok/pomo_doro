// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { CUSTOM_TAG_OPTION } from "@utils";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../utils/config", () => ({
  config: {
    get: (key: string) => store.get(key),
    set: (key: string, value: unknown) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  },
}));

const { useTagPicker } = await import("./useTagPicker");

describe("useTagPicker", () => {
  beforeEach(() => {
    store.clear();
  });

  it("cycles concrete tags without entering custom mode and supports custom input", () => {
    const { result } = renderHook(() => useTagPicker());

    expect(result.current.displayTag).toBe("General");

    act(() => {
      result.current.cycleConcreteTag();
    });
    expect(result.current.displayTag).toBe("Coding");
    expect(result.current.isCustomTagSelected).toBe(false);

    act(() => {
      result.current.setTagByName(CUSTOM_TAG_OPTION);
    });
    expect(result.current.isCustomTagSelected).toBe(true);

    act(() => {
      result.current.handleCustomInput("Rust", {});
    });
    expect(result.current.resolveTag()).toBe("Rust");
  });

  it("resolves initial non-default tag into custom text", () => {
    const { result } = renderHook(() => useTagPicker("Research"));
    expect(result.current.isCustomTagSelected).toBe(true);
    expect(result.current.resolveTag()).toBe("Research");
  });

  it("preserves stored tags longer than 20 chars without slicing", () => {
    const longTag = "backend-infrastructure-migration";
    const { result } = renderHook(() => useTagPicker(longTag));
    expect(result.current.isCustomTagSelected).toBe(true);
    expect(result.current.resolveTag()).toBe(longTag);

    act(() => {
      result.current.setTagByName("General");
    });
    expect(result.current.isCustomTagSelected).toBe(false);

    act(() => {
      result.current.setTagByName(longTag);
    });
    expect(result.current.isCustomTagSelected).toBe(true);
    expect(result.current.resolveTag()).toBe(longTag);
  });
});
