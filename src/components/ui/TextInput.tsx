import { Text, useWindowSize } from "ink";
import { useTheme } from "@hooks";
import { getSelectionRange, type TextInputState } from "@utils";

type TextInputProps = {
  state: TextInputState;
  placeholder: string;
  isActive: boolean;
  isFocused: boolean;
};

const computeWindow = (
  text: string,
  cursor: number,
  maxWidth: number,
): { slice: string; offset: number } => {
  if (text.length <= maxWidth) {
    return { slice: text, offset: 0 };
  }
  const half = Math.floor(maxWidth / 2);
  let start = Math.max(0, cursor - half);
  if (start + maxWidth > text.length) {
    start = Math.max(0, text.length - maxWidth);
  }
  return {
    slice: text.slice(start, start + maxWidth),
    offset: start,
  };
};

/** Single-line terminal text input with muted placeholder, cursor, and selection highlight. */
export const TextInput = ({
  state,
  placeholder,
  isActive,
  isFocused,
}: TextInputProps) => {
  const theme = useTheme();
  const { columns } = useWindowSize();
  const maxWidth = Math.max(20, columns - 38);

  if (state.value.length === 0) {
    return (
      <Text>
        {isFocused ? <Text color={theme.primary}>▌</Text> : null}
        <Text color={theme.muted} dimColor>
          {placeholder}
        </Text>
      </Text>
    );
  }

  if (!isFocused) {
    return (
      <Text color={isActive ? theme.primary : theme.text} bold={isActive}>
        {state.value.slice(0, maxWidth)}
      </Text>
    );
  }

  const { slice, offset } = computeWindow(state.value, state.cursor, maxWidth);
  const localCursor = Math.max(
    0,
    Math.min(state.cursor - offset, slice.length),
  );
  const selection = getSelectionRange(state);

  if (selection) {
    const selStart = Math.max(0, selection[0] - offset);
    const selEnd = Math.min(slice.length, selection[1] - offset);
    return (
      <Text>
        <Text color={theme.primary} bold={isActive}>
          {slice.slice(0, selStart)}
        </Text>
        <Text inverse color={theme.secondary} bold>
          {slice.slice(selStart, selEnd)}
        </Text>
        <Text color={theme.primary} bold={isActive}>
          {slice.slice(selEnd)}
        </Text>
      </Text>
    );
  }

  if (localCursor >= slice.length) {
    return (
      <Text>
        <Text color={theme.primary} bold={isActive}>
          {slice}
        </Text>
        <Text color={theme.primary}>█</Text>
      </Text>
    );
  }

  return (
    <Text>
      <Text color={theme.primary} bold={isActive}>
        {slice.slice(0, localCursor)}
      </Text>
      <Text inverse color={theme.primary} bold>
        {slice[localCursor]}
      </Text>
      <Text color={theme.primary} bold={isActive}>
        {slice.slice(localCursor + 1)}
      </Text>
    </Text>
  );
};
