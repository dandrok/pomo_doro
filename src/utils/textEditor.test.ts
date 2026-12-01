import { describe, it, expect } from "vitest";
import {
  createTextState,
  getSelectionRange,
  applyTextEditorKey,
} from "./textEditor";

describe("textEditor", () => {
  it("moves cursor left/right and jumps by word with ctrl", () => {
    let s = createTextState("fix auth bug");
    expect(s.cursor).toBe(12);

    s = applyTextEditorKey(s, "", { leftArrow: true }, 60);
    expect(s.cursor).toBe(11);

    s = applyTextEditorKey(s, "", { leftArrow: true, ctrl: true }, 60);
    expect(s.cursor).toBe(9);

    s = applyTextEditorKey(s, "", { leftArrow: true, ctrl: true }, 60);
    expect(s.cursor).toBe(4);

    s = applyTextEditorKey(s, "", { rightArrow: true, ctrl: true }, 60);
    expect(s.cursor).toBe(8);

    s = applyTextEditorKey(s, "", { home: true }, 60);
    expect(s.cursor).toBe(0);

    s = applyTextEditorKey(s, "", { end: true }, 60);
    expect(s.cursor).toBe(12);
  });

  it("selects characters and words with shift/ctrl+shift and replaces selection on type or delete", () => {
    let s = createTextState("hello world");

    s = applyTextEditorKey(
      s,
      "",
      { leftArrow: true, ctrl: true, shift: true },
      60,
    );
    expect(getSelectionRange(s)).toEqual([6, 11]);

    s = applyTextEditorKey(s, "pomo", {}, 60);
    expect(s.value).toBe("hello pomo");
    expect(s.cursor).toBe(10);
    expect(getSelectionRange(s)).toBeNull();

    // Select backwards two chars and delete them
    s = applyTextEditorKey(s, "", { leftArrow: true, shift: true }, 60);
    s = applyTextEditorKey(s, "", { leftArrow: true, shift: true }, 60);
    expect(getSelectionRange(s)).toEqual([8, 10]);

    s = applyTextEditorKey(s, "", { backspace: true }, 60);
    expect(s.value).toBe("hello po");
    expect(s.cursor).toBe(8);
  });

  it("supports ctrl+a select all, mid-string insert, delete key, and maxLength", () => {
    let s = createTextState("hello");
    s = applyTextEditorKey(s, "", { leftArrow: true }, 8);
    s = applyTextEditorKey(s, "", { leftArrow: true }, 8);
    s = applyTextEditorKey(s, "XYZ", {}, 8);
    expect(s.value).toBe("helXYZlo");
    expect(s.cursor).toBe(6);

    s = applyTextEditorKey(s, "", { delete: true }, 8);
    expect(s.value).toBe("helXYZo");

    s = applyTextEditorKey(s, "a", { ctrl: true }, 8);
    expect(getSelectionRange(s)).toEqual([0, 7]);
    s = applyTextEditorKey(s, "new", {}, 8);
    expect(s.value).toBe("new");
  });

  it("ignores kitty key release events", () => {
    const s = createTextState("abc");
    expect(applyTextEditorKey(s, "x", { eventType: "release" }, 10)).toBe(s);
  });
});
