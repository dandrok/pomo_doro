// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { useTextInput } from "./useTextInput";

describe("useTextInput", () => {
  it("tracks cursor, selection, and value updates", () => {
    const { result } = renderHook(() => useTextInput("hello", 20));
    expect(result.current.state.cursor).toBe(5);

    act(() => {
      result.current.handleKey("", { leftArrow: true, shift: true });
      result.current.handleKey("", { leftArrow: true, shift: true });
    });
    expect(result.current.state.selectionAnchor).toBe(5);
    expect(result.current.state.cursor).toBe(3);

    act(() => {
      result.current.handleKey("p!", {});
    });
    expect(result.current.state.value).toBe("help!");
    expect(result.current.state.cursor).toBe(5);

    act(() => {
      result.current.setValue("reset");
    });
    expect(result.current.state.value).toBe("reset");
    expect(result.current.state.selectionAnchor).toBeNull();
  });
});
