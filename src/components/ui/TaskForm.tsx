import { Box, Text } from "ink";
import { useTheme } from "@hooks";
import type { TodoFormField } from "@hooks";
import type { TextInputState } from "@utils";
import { FormRow } from "./FormRow";

type TaskFormProps = {
  formField: TodoFormField;
  titleState: TextInputState;
  customTagState: TextInputState;
  displayTag: string;
  isCustomTagSelected: boolean;
  canCycleTagArrows: boolean;
  formError: string | null;
};

/** Compact two-field drawer for adding a task to the Todo list. */
export const TaskForm = ({
  formField,
  titleState,
  customTagState,
  displayTag,
  isCustomTagSelected,
  canCycleTagArrows,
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
        value={titleState.value}
        textState={titleState}
        placeholder="Start typing task title..."
        isActive={formField === "title"}
        showArrows={false}
        isFocused={formField === "title"}
      />
      <FormRow
        label="Tag"
        value={displayTag}
        textState={isCustomTagSelected ? customTagState : undefined}
        placeholder="Start typing custom tag..."
        isActive={formField === "tag"}
        color={theme.secondary}
        showArrows={canCycleTagArrows}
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
