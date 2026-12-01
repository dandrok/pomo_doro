import { config } from "./config";
import { DEFAULT_TAGS } from "./constants";

export const CUSTOM_TAG_OPTION = "[Custom...]";

/** Build the ordered unique tag list (recent custom tags, defaults, then custom entry). */
export const getAvailableTags = (): string[] => {
  const recent = config.get("recentTags") || [];
  return Array.from(new Set([...recent, ...DEFAULT_TAGS, CUSTOM_TAG_OPTION]));
};

/** Persist a non-default custom tag at the front of the recent tags MRU list. */
export const recordRecentTag = (tag: string): void => {
  const clean = tag.trim();
  if (!clean || clean === "General" || clean === CUSTOM_TAG_OPTION) return;
  const recent = config.get("recentTags") || [];
  const updated = [clean, ...recent.filter((t) => t !== clean)].slice(0, 5);
  config.set("recentTags", updated);
};
