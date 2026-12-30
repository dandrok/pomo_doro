import type { DailyStats } from "@types";

type StatField = "focusSeconds" | "completedPomodoros";

const DAY_FIELD_BY_STAT: Record<
  StatField,
  "totalFocusSeconds" | "completedPomodoros"
> = {
  focusSeconds: "totalFocusSeconds",
  completedPomodoros: "completedPomodoros",
};

const incrementDayStat = (
  history: DailyStats[],
  date: string,
  tag: string,
  field: StatField,
): DailyStats[] => {
  const cleanTag = tag.trim() || "General";
  const todayIndex = history.findIndex((h) => h.date === date);
  const dayField = DAY_FIELD_BY_STAT[field];

  if (todayIndex !== -1) {
    const day = history[todayIndex];
    if (day) {
      const updatedHistory = [...history];
      const tags = day.tags || {};
      const tagData = tags[cleanTag] || {
        focusSeconds: 0,
        completedPomodoros: 0,
      };

      updatedHistory[todayIndex] = {
        ...day,
        [dayField]: day[dayField] + 1,
        tags: {
          ...tags,
          [cleanTag]: {
            ...tagData,
            [field]: tagData[field] + 1,
          },
        },
      };
      return updatedHistory;
    }
  }

  return [
    ...history,
    {
      date,
      totalFocusSeconds: field === "focusSeconds" ? 1 : 0,
      completedPomodoros: field === "completedPomodoros" ? 1 : 0,
      tags: {
        [cleanTag]: {
          focusSeconds: field === "focusSeconds" ? 1 : 0,
          completedPomodoros: field === "completedPomodoros" ? 1 : 0,
        },
      },
    },
  ];
};

export const updateFocusTime = (
  history: DailyStats[],
  date: string,
  tag: string = "General",
): DailyStats[] => incrementDayStat(history, date, tag, "focusSeconds");

export const incrementPomodoroCount = (
  history: DailyStats[],
  date: string,
  tag: string = "General",
): DailyStats[] => incrementDayStat(history, date, tag, "completedPomodoros");

export const calculateTotals = (history: DailyStats[]) => {
  const totalFocusSeconds = history.reduce(
    (acc, curr) => acc + curr.totalFocusSeconds,
    0,
  );
  const totalCompleted = history.reduce(
    (acc, curr) => acc + curr.completedPomodoros,
    0,
  );

  return { totalFocusSeconds, totalCompleted };
};

export type TagTotal = {
  tag: string;
  focusSeconds: number;
  completedPomodoros: number;
};

export const calculateTagTotals = (history: DailyStats[]): TagTotal[] => {
  const totalsMap: { [tag: string]: { seconds: number; pomodoros: number } } =
    {};

  for (const day of history) {
    if (day.tags) {
      for (const [tag, stats] of Object.entries(day.tags)) {
        if (!totalsMap[tag]) {
          totalsMap[tag] = { seconds: 0, pomodoros: 0 };
        }
        totalsMap[tag].seconds += stats.focusSeconds;
        totalsMap[tag].pomodoros += stats.completedPomodoros;
      }
    } else {
      const tag = "General";
      if (!totalsMap[tag]) {
        totalsMap[tag] = { seconds: 0, pomodoros: 0 };
      }
      totalsMap[tag].seconds += day.totalFocusSeconds;
      totalsMap[tag].pomodoros += day.completedPomodoros;
    }
  }

  return Object.entries(totalsMap)
    .map(([tag, data]) => ({
      tag,
      focusSeconds: data.seconds,
      completedPomodoros: data.pomodoros,
    }))
    .sort((a, b) => b.focusSeconds - a.focusSeconds);
};
