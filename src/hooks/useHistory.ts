import { useState } from "react";
import type { DailyStats } from "@types";
import { config, calculateTotals, IS_TEST_MODE } from "@utils";

const seedTestHistory = (): DailyStats[] => {
  const mockHistory: DailyStats[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);

    const totalFocusSeconds = Math.floor(Math.random() * 7200) + 1800;
    const completedPomodoros = Math.floor(Math.random() * 5) + 1;

    const codingPomos = Math.floor(Math.random() * completedPomodoros);
    const codingSecs = Math.floor(
      (codingPomos / completedPomodoros) * totalFocusSeconds,
    );
    const reviewPomos = completedPomodoros - codingPomos;
    const reviewSecs = totalFocusSeconds - codingSecs;

    const tags: Record<
      string,
      { focusSeconds: number; completedPomodoros: number }
    > = {};
    if (codingSecs > 0 || codingPomos > 0) {
      tags["Coding"] = {
        focusSeconds: codingSecs,
        completedPomodoros: codingPomos,
      };
    }
    if (reviewSecs > 0 || reviewPomos > 0) {
      tags["Review"] = {
        focusSeconds: reviewSecs,
        completedPomodoros: reviewPomos,
      };
    }

    mockHistory.push({
      date: d.toISOString().split("T")[0]!,
      totalFocusSeconds,
      completedPomodoros,
      tags,
    });
  }
  config.set("history", mockHistory);
  return mockHistory;
};

/** Read-only history view hook for the Productivity Dashboard. */
export const useHistory = () => {
  const [history] = useState<DailyStats[]>(() => {
    const saved = config.get("history") || [];
    if (IS_TEST_MODE && saved.length === 0) {
      return seedTestHistory();
    }
    return saved;
  });

  const totals = calculateTotals(history);

  return {
    history,
    totals,
  };
};
