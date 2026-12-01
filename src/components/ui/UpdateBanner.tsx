import { Box, Text, useWindowSize } from "ink";
import { useTheme } from "@hooks";
import { NARROW_COLUMNS_THRESHOLD } from "./FooterBar";

type UpdateBannerProps = {
  latestVersion: string;
  marginTop?: number;
};

export const UpdateBanner = ({
  latestVersion,
  marginTop = 0,
}: UpdateBannerProps) => {
  const theme = useTheme();
  const { columns } = useWindowSize();
  const isNarrow = columns < NARROW_COLUMNS_THRESHOLD;

  return (
    <Box marginTop={marginTop} flexWrap="wrap">
      <Text dimColor color={theme.muted}>
        <Text dimColor color={theme.primary}>
          [update]
        </Text>{" "}
        {isNarrow
          ? `v${latestVersion} · pomo update`
          : `v${latestVersion} available · run pomo update`}
      </Text>
    </Box>
  );
};
