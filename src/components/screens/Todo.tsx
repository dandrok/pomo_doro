import { Box, Text } from "ink";
import { Layout, TaskForm, TaskRow, HELP_CONTROL, type Control } from "@ui";
import { useTheme, useHelp, useTasks, useTodoScreen } from "@hooks";
import type { Task } from "@types";

type TodoProps = {
  onStartTask: (task: Task) => void;
  onBack: VoidFunction;
};

export const Todo = ({ onStartTask, onBack }: TodoProps) => {
  const theme = useTheme();
  const { isHelpOpen, toggleHelp } = useHelp();
  const { tasks, addTask, toggleDone, removeTask } = useTasks();

  const screen = useTodoScreen({
    tasks,
    onStartTask,
    onBack,
    onAddTask: addTask,
    onToggleDone: toggleDone,
    onRemoveTask: removeTask,
    isHelpOpen,
    onToggleHelp: toggleHelp,
  });

  const doneCount = tasks.filter((t) => t.done).length;
  const title =
    tasks.length > 0 ? `Todo (${doneCount}/${tasks.length})` : "Todo";

  const footerControls: Control[] =
    screen.mode === "add"
      ? [
          {
            key: "tab",
            label: "cycle tag",
            description: "Cycles tags while typing the title",
          },
          {
            key: "↑/↓",
            label: "fields",
            description: "Moves between title and tag",
          },
          {
            key: "◀/▶",
            label: "tag/cursor",
            description:
              "Moves the text cursor or cycles tags (supports Ctrl/Shift selection)",
          },
          {
            key: "enter",
            label: "save",
            description: "Saves the task",
          },
          {
            key: "esc",
            label: "cancel",
            description: "Cancels without saving",
          },
        ]
      : [
          {
            key: "enter",
            label: tasks.length > 0 ? "start" : "add",
            description:
              tasks.length > 0
                ? "Starts a pomodoro on the selected task"
                : "Opens Add Task when the list is empty",
          },
          {
            key: "a",
            label: "add",
            description: "Adds a new task",
          },
          {
            key: "space",
            label: "done",
            description: "Toggles completion on the selected task",
          },
          {
            key: "x",
            label: "delete",
            description: "Removes the selected task",
          },
          {
            key: "esc",
            label: "menu",
            description: "Returns to the main menu",
          },
          HELP_CONTROL,
        ];

  return (
    <Layout
      title={title}
      isHelpOpen={isHelpOpen}
      footerControls={footerControls}
    >
      {screen.mode === "add" ? (
        <TaskForm
          formField={screen.formField}
          titleState={screen.titleState}
          customTagState={screen.customTagState}
          displayTag={screen.displayTag}
          isCustomTagSelected={screen.isCustomTagSelected}
          canCycleTagArrows={screen.canCycleTagArrows}
          formError={screen.formError}
        />
      ) : tasks.length === 0 ? (
        <Box flexDirection="column" marginBottom={1}>
          <Text color={theme.muted}>
            No tasks yet. Press [Enter] or [a] to add one.
          </Text>
        </Box>
      ) : (
        <Box flexDirection="column" marginBottom={1}>
          {tasks.map((task, idx) => (
            <TaskRow
              key={task.id}
              task={task}
              isActive={idx === screen.selectedIndex}
            />
          ))}
        </Box>
      )}
    </Layout>
  );
};
