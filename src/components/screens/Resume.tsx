import { Box, Text, useInput } from "ink";
import { Timer } from "./Timer";
import { config, hasResumableSession, resolveSessionDurations } from "@utils";
import type { UpdateInfo } from "@types";

type ResumeProps = {
  onBack: () => void;
  updateInfo?: UpdateInfo | null | undefined;
};

export const Resume = ({ onBack, updateInfo }: ResumeProps) => {
  const session = config.get("activeSession");
  const isResumable = hasResumableSession(session);

  useInput(
    (_input, key) => {
      if (key.escape) onBack();
    },
    { isActive: !isResumable },
  );

  if (!isResumable) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color="red">
          No previous session found. Start a New Session first.
        </Text>
        <Text color="gray">Press ESC to return to menu.</Text>
      </Box>
    );
  }

  const { focus, shortBreak, longBreak } = resolveSessionDurations(
    {
      focus: session.focus ?? session.time,
      shortBreak: session.shortBreak,
      longBreak: session.longBreak,
    },
    undefined,
  );

  return (
    <Timer
      focus={focus}
      shortBreak={shortBreak}
      longBreak={longBreak}
      tag={session.tag}
      description={session.description}
      taskId={session.taskId}
      initialSecondsRemaining={session.timeOut}
      initialMode={session.mode}
      initialPomodoroCount={session.pomodoroCount}
      updateInfo={updateInfo}
      onBack={onBack}
    />
  );
};
