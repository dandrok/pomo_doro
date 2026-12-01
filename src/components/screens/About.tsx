import { Box, Text, useInput } from "ink";
import { Layout, HELP_CONTROL } from "@ui";
import { useHelp, useTheme } from "@hooks";
import {
  APP_VERSION,
  APP_AUTHOR,
  APP_DESCRIPTION,
  APP_LINKS,
  TECHNOLOGIES,
} from "@utils";
import type { UpdateInfo } from "@types";

type AboutProps = {
  onBack: () => void;
  updateInfo?: UpdateInfo | null | undefined;
};

export const About = ({ onBack, updateInfo }: AboutProps) => {
  const { isHelpOpen, toggleHelp } = useHelp();
  const theme = useTheme();

  useInput((input, key) => {
    if (isHelpOpen) return;
    if (input === "h") {
      toggleHelp();
      return;
    }
    if (key.escape) {
      onBack();
    }
  });

  return (
    <Layout
      title="About Pomo Doro"
      isHelpOpen={isHelpOpen}
      footerControls={[
        {
          key: "esc",
          label: "back to menu",
          description: "Returns to the main menu",
        },
        HELP_CONTROL,
      ]}
    >
      <Box flexDirection="column" marginBottom={1}>
        <Text>
          Version: <Text color="green">{APP_VERSION}</Text>
          {updateInfo && (
            <Text color={theme.primary}>
              {" "}
              (v{updateInfo.latestVersion} available — run `pomo update`)
            </Text>
          )}
        </Text>
        <Text>
          Author: <Text color="yellow">{APP_AUTHOR}</Text>
        </Text>
        <Text>Description: {APP_DESCRIPTION}</Text>
      </Box>

      <Box flexDirection="column" marginBottom={1}>
        <Text bold underline>
          Technologies
        </Text>
        {TECHNOLOGIES.map((tech) => (
          <Text key={tech}>- {tech}</Text>
        ))}
      </Box>

      <Box flexDirection="column" marginBottom={1}>
        <Text bold underline>
          Contact & Links
        </Text>
        <Text>
          GitHub: <Text color="blue">{APP_LINKS.github}</Text>
        </Text>
        <Text>
          NPM: <Text color="magenta">{APP_LINKS.npm}</Text>
        </Text>
      </Box>
    </Layout>
  );
};
