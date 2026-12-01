export type TextInputState = {
  value: string;
  cursor: number;
  selectionAnchor: number | null;
};

export type TextEditorKey = {
  leftArrow?: boolean;
  rightArrow?: boolean;
  home?: boolean;
  end?: boolean;
  backspace?: boolean;
  delete?: boolean;
  ctrl?: boolean;
  shift?: boolean;
  meta?: boolean;
  eventType?: "press" | "repeat" | "release" | undefined;
};

export const createTextState = (initialValue = ""): TextInputState => ({
  value: initialValue,
  cursor: initialValue.length,
  selectionAnchor: null,
});

export const getSelectionRange = (
  state: TextInputState,
): [number, number] | null => {
  if (
    state.selectionAnchor === null ||
    state.selectionAnchor === state.cursor
  ) {
    return null;
  }
  return [
    Math.min(state.selectionAnchor, state.cursor),
    Math.max(state.selectionAnchor, state.cursor),
  ];
};

const prevWordBoundary = (text: string, cursor: number): number => {
  let i = Math.max(0, Math.min(cursor, text.length));
  while (i > 0 && /\s/.test(text[i - 1]!)) i--;
  while (i > 0 && !/\s/.test(text[i - 1]!)) i--;
  return i;
};

const nextWordBoundary = (text: string, cursor: number): number => {
  const len = text.length;
  let i = Math.max(0, Math.min(cursor, len));
  while (i < len && /\s/.test(text[i]!)) i++;
  while (i < len && !/\s/.test(text[i]!)) i++;
  return i;
};

const prevCodePointStart = (text: string, cursor: number): number => {
  if (cursor <= 0) return 0;
  if (cursor >= 2) {
    const low = text.charCodeAt(cursor - 1);
    const high = text.charCodeAt(cursor - 2);
    if (low >= 0xdc00 && low <= 0xdfff && high >= 0xd800 && high <= 0xdbff) {
      return cursor - 2;
    }
  }
  return cursor - 1;
};

const isPrintableText = (input: string): boolean => {
  if (input.length === 0) return false;
  for (const ch of input) {
    const cp = ch.codePointAt(0)!;
    if (
      cp <= 0x1f ||
      (cp >= 0x7f && cp <= 0x9f) ||
      cp === 0x2028 ||
      cp === 0x2029
    ) {
      return false;
    }
  }
  return true;
};

const moveCursor = (
  state: TextInputState,
  nextCursor: number,
  extendSelection: boolean,
): TextInputState => {
  const clamped = Math.max(0, Math.min(nextCursor, state.value.length));
  if (extendSelection) {
    return {
      value: state.value,
      cursor: clamped,
      selectionAnchor: state.selectionAnchor ?? state.cursor,
    };
  }
  return {
    value: state.value,
    cursor: clamped,
    selectionAnchor: null,
  };
};

const replaceRange = (
  state: TextInputState,
  start: number,
  end: number,
  inserted: string,
  maxLength: number,
): TextInputState => {
  const before = state.value.slice(0, start);
  const after = state.value.slice(end);
  const available = Math.max(0, maxLength - (before.length + after.length));
  const clipped = inserted.slice(0, available);
  return {
    value: before + clipped + after,
    cursor: start + clipped.length,
    selectionAnchor: null,
  };
};

/**
 * Pure key reducer for single-line text inputs supporting cursor navigation,
 * Ctrl word jumps, Shift/Ctrl+Shift selection, Ctrl+A select-all, Backspace,
 * Delete, and printable text insertion/replacement.
 */
export const applyTextEditorKey = (
  state: TextInputState,
  input: string,
  key: TextEditorKey,
  maxLength: number,
): TextInputState => {
  if (key.eventType === "release") return state;

  const selection = getSelectionRange(state);

  if (key.ctrl && !key.meta && !key.shift && input.toLowerCase() === "a") {
    return {
      value: state.value,
      cursor: state.value.length,
      selectionAnchor: state.value.length > 0 ? 0 : null,
    };
  }

  if (key.leftArrow) {
    if (selection && !key.shift && !key.ctrl) {
      return moveCursor(state, selection[0], false);
    }
    const target = key.ctrl
      ? prevWordBoundary(state.value, state.cursor)
      : state.cursor - 1;
    return moveCursor(state, target, Boolean(key.shift));
  }

  if (key.rightArrow) {
    if (selection && !key.shift && !key.ctrl) {
      return moveCursor(state, selection[1], false);
    }
    const target = key.ctrl
      ? nextWordBoundary(state.value, state.cursor)
      : state.cursor + 1;
    return moveCursor(state, target, Boolean(key.shift));
  }

  if (key.home) {
    return moveCursor(state, 0, Boolean(key.shift));
  }

  if (key.end) {
    return moveCursor(state, state.value.length, Boolean(key.shift));
  }

  if (key.backspace) {
    if (selection) {
      return replaceRange(state, selection[0], selection[1], "", maxLength);
    }
    if (state.cursor === 0) return state;
    const start = key.ctrl
      ? prevWordBoundary(state.value, state.cursor)
      : prevCodePointStart(state.value, state.cursor);
    return replaceRange(state, start, state.cursor, "", maxLength);
  }

  if (key.delete) {
    if (selection) {
      return replaceRange(state, selection[0], selection[1], "", maxLength);
    }
    if (state.cursor >= state.value.length) return state;
    const end = key.ctrl
      ? nextWordBoundary(state.value, state.cursor)
      : state.cursor + 1;
    return replaceRange(state, state.cursor, end, "", maxLength);
  }

  if (!key.ctrl && !key.meta && isPrintableText(input)) {
    const start = selection ? selection[0] : state.cursor;
    const end = selection ? selection[1] : state.cursor;
    return replaceRange(state, start, end, input, maxLength);
  }

  return state;
};
