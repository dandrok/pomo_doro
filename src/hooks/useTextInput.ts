import { useState, useCallback, useRef } from "react";
import {
  createTextState,
  applyTextEditorKey,
  type TextInputState,
  type TextEditorKey,
} from "@utils";

/** Stateful single-line text editor hook shared across all TUI text inputs. */
export const useTextInput = (initialValue = "", maxLength = 60) => {
  const initial = createTextState(initialValue.slice(0, maxLength));
  const [state, setState] = useState<TextInputState>(initial);
  const stateRef = useRef<TextInputState>(initial);

  const setValue = useCallback(
    (nextValue: string) => {
      const next = createTextState(nextValue.slice(0, maxLength));
      stateRef.current = next;
      setState(next);
    },
    [maxLength],
  );

  const handleKey = useCallback(
    (input: string, key: TextEditorKey): TextInputState => {
      const next = applyTextEditorKey(stateRef.current, input, key, maxLength);
      stateRef.current = next;
      setState(next);
      return next;
    },
    [maxLength],
  );

  return {
    state,
    setValue,
    handleKey,
  };
};
