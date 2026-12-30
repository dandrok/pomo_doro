import { Box, Text, useInput } from "ink";
import { useState } from "react";
import { config, cycleIndex, THEMES } from "@utils";
import { useHelp } from "@hooks";
import {
  ProgressBar,
  FooterBar,
  HelpOverlay,
  HELP_CONTROL,
  type Control,
} from "@ui";
import type { FontId, ThemeId } from "@types";

type AppearanceProps = {
  onBack: () => void;
};

const FONTS: FontId[] = [
  "block",
  "simpleBlock",
  "simple3d",
  "3d",
  "chrome",
  "slick",
  "grid",
  "tiny",
];

const THEME_KEYS = Object.keys(THEMES) as ThemeId[];

const FOOTER_CONTROLS: Control[] = [
  {
    key: "◀/▶",
    label: "font",
    description: "Cycles through timer clock fonts",
  },
  {
    key: "▲/▼",
    label: "theme",
    description: "Cycles through color themes",
  },
  {
    key: "enter",
    label: "save & apply",
    description: "Saves the selected font and theme and returns to Settings",
  },
  {
    key: "esc",
    label: "cancel",
    description: "Discards changes and returns to Settings",
  },
  HELP_CONTROL,
];

export const Appearance = ({ onBack }: AppearanceProps) => {
  const { isHelpOpen, toggleHelp } = useHelp();

  const [fontIdx, setFontIdx] = useState<number>(() => {
    const savedFont = config.get("timerFont");
    const idx = savedFont ? FONTS.indexOf(savedFont) : -1;
    return idx !== -1 ? idx : 0;
  });

  const [themeIdx, setThemeIdx] = useState<number>(() => {
    const savedTheme = config.get("timerTheme");
    const idx = savedTheme ? THEME_KEYS.indexOf(savedTheme) : -1;
    return idx !== -1 ? idx : 0;
  });

  const selectedFont = FONTS[fontIdx]!;
  const selectedThemeKey = THEME_KEYS[themeIdx]!;
  const selectedTheme = THEMES[selectedThemeKey]!;

  useInput((input, key) => {
    if (isHelpOpen) return;

    if (input === "h") {
      toggleHelp();
      return;
    }

    if (key.escape) {
      onBack();
      return;
    }

    if (key.return) {
      config.set("timerFont", selectedFont);
      config.set("timerTheme", selectedThemeKey);
      onBack();
      return;
    }

    if (key.leftArrow) {
      setFontIdx((prev) => cycleIndex(prev, FONTS.length, "prev"));
      return;
    }

    if (key.rightArrow) {
      setFontIdx((prev) => cycleIndex(prev, FONTS.length, "next"));
      return;
    }

    if (key.upArrow) {
      setThemeIdx((prev) => cycleIndex(prev, THEME_KEYS.length, "prev"));
      return;
    }

    if (key.downArrow) {
      setThemeIdx((prev) => cycleIndex(prev, THEME_KEYS.length, "next"));
    }
  });

  return (
    <Box flexDirection="column" padding={1}>
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor={selectedTheme.primary}
        padding={1}
        width="100%"
        alignItems="center"
      >
        <Box flexDirection="row" justifyContent="space-between" width="100%">
          <Box flexDirection="column">
            <Text bold color={selectedTheme.primary}>
              Appearance Setup
            </Text>
            <Text color={selectedTheme.text}>
              Adjust the visual style of your timer.
            </Text>
          </Box>
          <Box flexDirection="column" alignItems="flex-end">
            <Text>
              <Text color={selectedTheme.primary}>◀ ▶</Text> Font:{" "}
              <Text bold color={selectedTheme.text}>
                {selectedFont}
              </Text>
            </Text>
            <Text>
              <Text color={selectedTheme.primary}>▲ ▼</Text> Theme:{" "}
              <Text bold color={selectedTheme.text}>
                {selectedTheme.label}
              </Text>
            </Text>
          </Box>
        </Box>

        <Box marginTop={1} marginBottom={1} flexDirection="column" width="100%">
          {isHelpOpen ? (
            <HelpOverlay controls={FOOTER_CONTROLS} />
          ) : (
            <ProgressBar
              secondsRemaining={1500}
              progress={0.5}
              mode="work"
              pomodoroCount={3}
              dailyCompletedCount={3}
              dailyFocusSeconds={4500}
              goalDisplayMode="both"
              isPaused={false}
              isMuted={false}
              tag="Preview"
              description="Visualizing the new theme..."
              fontOverride={selectedFont}
              themeOverride={selectedThemeKey}
            />
          )}
        </Box>
      </Box>
      <FooterBar controls={FOOTER_CONTROLS} />
    </Box>
  );
};
