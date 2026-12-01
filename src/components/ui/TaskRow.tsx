import { Box, Text } from "ink";
import { useTheme } from "@hooks";
import { formatTaskProgress } from "@utils";
import type { Task } from "@types";

type TaskRowProps = {
  task: Task;
  isActive: boolean;
};

/** Single task item row inside the Todo checklist. */
export const TaskRow = ({ task, isActive }: TaskRowProps) => {
  const theme = useTheme();
  const progress = formatTaskProgress(task);

  return (
    <Box gap={1}>
      <Text color={isActive ? theme.primary : theme.muted}>
        {isActive ? "❯" : " "}
      </Text>
      <Text color={task.done ? theme.success : theme.text}>
        {task.done ? "[✓]" : "[ ]"}
      </Text>
      <Text
        color={task.done ? theme.muted : isActive ? theme.primary : theme.text}
        bold={isActive && !task.done}
        strikethrough={task.done}
      >
        {task.title}
      </Text>
      <Text color={task.done ? theme.muted : theme.secondary}>
        [{task.tag}]
      </Text>
      {progress ? <Text color={theme.muted}>{progress}</Text> : null}
    </Box>
  );
};
