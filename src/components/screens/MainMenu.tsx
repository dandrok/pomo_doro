import { Layout, ThemeSelect, UpdateBanner } from "@ui";
import { menuItems, config, pruneStaleTasks, getTodayDate } from "@utils";
import type { MenuItems, UpdateInfo } from "@types";

type MainMenuProps = {
  onSelect: (item: MenuItems) => void;
  updateInfo?: UpdateInfo | null | undefined;
};

export const MainMenu = ({ onSelect, updateInfo }: MainMenuProps) => {
  const tasks = pruneStaleTasks(config.get("tasks") ?? [], getTodayDate());
  const doneCount = tasks.filter((t) => t.done).length;
  const session = config.get("activeSession");
  const hasSavedSession =
    session &&
    (typeof session.focus === "number" || typeof session.time === "number");
  const continueHint = hasSavedSession
    ? session.description || session.tag
    : undefined;

  const items: MenuItems[] = menuItems.map((item) => {
    if (item.value === "todo" && tasks.length > 0) {
      return { ...item, label: `Todo [${doneCount}/${tasks.length}]` };
    }
    if (item.value === "resume" && continueHint) {
      return { ...item, label: `Continue [${continueHint}]` };
    }
    return item;
  });

  return (
    <Layout title="Pomo Doro">
      <ThemeSelect items={items} onSelect={onSelect} />
      {updateInfo && (
        <UpdateBanner latestVersion={updateInfo.latestVersion} marginTop={1} />
      )}
    </Layout>
  );
};
