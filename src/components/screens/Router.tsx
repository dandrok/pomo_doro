import { Text } from "ink";
import { MainMenu } from "./MainMenu";
import { Todo } from "./Todo";
import { TimeSelect } from "./TimeSelect";
import { SessionSetup } from "./SessionSetup";
import { History } from "./History";
import { About } from "./About";
import { Settings } from "./Settings";
import { Appearance } from "./Appearance";
import { Resume } from "./Resume";
import type {
  Screen,
  MenuItems,
  TimeSelectItem,
  Task,
  UpdateInfo,
} from "@types";

type RouterProps = {
  screen: Screen;
  setScreen: (screen: Screen) => void;
  pendingSessionConfig: {
    focus: number;
    shortBreak: number;
    longBreak: number;
  } | null;
  onSessionSetupStart: (
    focus: number,
    shortBreak: number,
    longBreak: number,
    tag: string,
    description: string,
    taskId?: string | undefined,
  ) => void;
  onSessionSetupCancel: VoidFunction;
  onStartTask: (task: Task) => void;
  startHandleSelect: (item: MenuItems) => void;
  timeHandlerSelect: (item: TimeSelectItem) => void;
  updateInfo?: UpdateInfo | null | undefined;
};

export const Router = ({
  screen,
  setScreen,
  pendingSessionConfig,
  onSessionSetupStart,
  onSessionSetupCancel,
  onStartTask,
  startHandleSelect,
  timeHandlerSelect,
  updateInfo,
}: RouterProps) => {
  const screens: Record<Screen, () => React.ReactNode> = {
    menu: () => (
      <MainMenu onSelect={startHandleSelect} updateInfo={updateInfo} />
    ),
    todo: () => (
      <Todo onStartTask={onStartTask} onBack={() => setScreen("menu")} />
    ),
    "time-select": () => <TimeSelect onSelect={timeHandlerSelect} />,
    "custom-wizard": () => (
      <SessionSetup
        initialFocus={25}
        initialShortBreak={5}
        initialLongBreak={15}
        startFocusedOnStartButton={false}
        onStart={onSessionSetupStart}
        onCancel={onSessionSetupCancel}
      />
    ),
    "task-setup": () => (
      <SessionSetup
        initialFocus={pendingSessionConfig?.focus ?? 25}
        initialShortBreak={pendingSessionConfig?.shortBreak ?? 5}
        initialLongBreak={pendingSessionConfig?.longBreak ?? 15}
        startFocusedOnStartButton={true}
        onStart={onSessionSetupStart}
        onCancel={onSessionSetupCancel}
      />
    ),
    resume: () => (
      <Resume onBack={() => setScreen("menu")} updateInfo={updateInfo} />
    ),
    history: () => <History onBack={() => setScreen("menu")} />,
    settings: () => (
      <Settings
        onBack={() => setScreen("menu")}
        onNavigateAppearance={() => setScreen("appearance")}
      />
    ),
    appearance: () => <Appearance onBack={() => setScreen("settings")} />,
    about: () => (
      <About onBack={() => setScreen("menu")} updateInfo={updateInfo} />
    ),
    exit: () => <Text>have a nice day and stay focus!</Text>,
  };

  return screens[screen]();
};
