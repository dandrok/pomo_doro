import { useState, useCallback, useRef } from "react";
import {
  createTextState,
  applyTextEditorKey,
  type TextInputState,
  type TextEditorKey,
} from "@utils";

/** Stateful single-line text editor hook shared across all TUI text inputs. */
export const useTextInput = (initialValue = "", maxLength = 60) => {
  // Preserve programmatic initial/set values verbatim (e.g. stored task titles or
  // >20-char tags) while `handleKey` caps interactive typing at `maxLength`.
  const initial = createTextState(initialValue);
  const [state, setState] = useState<TextInputState>(initial);
  const stateRef = useRef<TextInputState>(initial);

  const setValue = useCallback((nextValue: string) => {
    const next = createTextState(nextValue);
    stateRef.current = next;
    setState(next);
  }, []);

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
