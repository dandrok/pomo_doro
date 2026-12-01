import { Box, Text } from "ink";
import { useTheme } from "@hooks";
import type { TodoFormField } from "@hooks";
import { FormRow } from "./FormRow";

type TaskFormProps = {
  formField: TodoFormField;
  titleText: string;
  displayTag: string;
  isCustomTagSelected: boolean;
  formError: string | null;
};

/** Compact two-field drawer for adding a task to the Todo list. */
export const TaskForm = ({
  formField,
  titleText,
  displayTag,
  isCustomTagSelected,
  formError,
}: TaskFormProps) => {
  const theme = useTheme();

  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box marginBottom={1}>
        <Text bold color={theme.secondary}>
          Add Task
        </Text>
      </Box>
      <FormRow
        label="Title"
        value={titleText || "Type task title..."}
        isActive={formField === "title"}
        color={titleText ? theme.text : theme.muted}
        showArrows={false}
        isFocused={formField === "title"}
      />
      <FormRow
        label="Tag"
        value={displayTag}
        isActive={formField === "tag"}
        color={theme.secondary}
        showArrows={!isCustomTagSelected}
        isFocused={formField === "tag" && isCustomTagSelected}
      />
      {formError && (
        <Box marginTop={1}>
          <Text color={theme.error}>{formError}</Text>
        </Box>
      )}
    </Box>
  );
};
