import { config, resolveTheme } from "@utils";
import type { ThemePalette } from "@utils";

export const useTheme = (): ThemePalette =>
  resolveTheme(config.get("timerTheme"));
