import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import { config, CUSTOM_TAG_OPTION } from "@utils";
import { useTagPicker } from "./useTagPicker";

describe("useTagPicker", () => {
  beforeEach(() => {
    config.set("recentTags", []);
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
});
