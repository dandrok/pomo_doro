import React from "react";
import { Box, Text } from "ink";
import { useTheme } from "@hooks";
import type { TextInputState } from "@utils";
import { TextInput } from "./TextInput";

type FormRowProps = {
  label: string;
  value: string;
  isActive: boolean;
  color?: string;
  showArrows?: boolean;
  isFocused?: boolean; // highlight indicating it accepts direct input
  textState?: TextInputState | undefined;
  placeholder?: string | undefined;
};

export const FormRow = ({
  label,
  value,
  isActive,
  color,
  showArrows = true,
  isFocused = false,
  textState,
  placeholder,
}: FormRowProps) => {
  const theme = useTheme();
  const activeColor = color || theme.primary;
  const leftArrow = isActive && showArrows && !isFocused ? "◀ " : "  ";
  const rightArrow = isActive && showArrows && !isFocused ? " ▶" : "";

  return (
    <Box marginY={0} height={1}>
      <Text color={isActive ? theme.secondary : theme.text} bold={isActive}>
        {isActive ? " ❯ " : "   "}
        {label.padEnd(28)}
      </Text>
      <Text color={isActive ? activeColor : theme.text} bold={isActive}>
        {leftArrow}
      </Text>
      <Box minWidth={30} flexGrow={1} justifyContent="flex-start">
        {textState !== undefined ? (
          <TextInput
            state={textState}
            placeholder={placeholder ?? ""}
            isActive={isActive}
            isFocused={isFocused}
          />
        ) : isFocused ? (
          <Text color={theme.primary} bold={isActive}>
            {value}
            <Text color={theme.primary} dimColor>
              █
            </Text>
          </Text>
        ) : (
          <Text color={isActive ? activeColor : theme.text} bold={isActive}>
            {value}
            {rightArrow}
          </Text>
        )}
      </Box>
    </Box>
  );
};
