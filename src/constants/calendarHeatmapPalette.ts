import type { AppColorScheme } from "./theme";
import {
  type CalendarHeatmapLevelCount,
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  type ExpenseMarker,
} from "./calendarHeatmap";
import { DarkColors, LightColors } from "./colorPalettes";
import { FixedColors } from "./fixedColors";

type PaletteColors = {
  backgrounds: readonly string[] & { length: typeof CalendarHeatmapLevelCount };
  text: string;
  weekend: string;
  income: string;
  today: string;
  onToday: string;
};

const FIRST_LEVEL_WITH_SELECTION_INSET = 4;

function palette(colors: PaletteColors) {
  const labels = {
    text: { color: colors.text },
    weekend: { color: colors.weekend },
    income: { color: colors.income },
    todayBadge: { backgroundColor: colors.today, overflow: "hidden" as const },
    todayText: { color: colors.onToday },
  };
  const levels = colors.backgrounds.map((backgroundColor, index) => ({
    ...labels,
    cell: { backgroundColor },
    needsSelectionInset: index + 1 >= FIRST_LEVEL_WITH_SELECTION_INSET,
  }));
  const toneFor = (marker?: ExpenseMarker) =>
    typeof marker === "number" ? levels[marker - 1] : undefined;
  return { ...labels, levels, toneFor };
}

export const CalendarHeatmapPalette = {
  light: palette({
    backgrounds: ["#fbefe9", "#f6cfc1", "#e69d86", "#d17f69", "#ec673f"],
    text: LightColors.text,
    weekend: "#3a231c",
    income: "#00301a",
    today: "#752c1e",
    onToday: FixedColors.white,
  }),
  dark: palette({
    backgrounds: ["#372622", "#56332b", "#744236", "#925343", "#b54c2c"],
    text: DarkColors.text,
    weekend: "#ffede5",
    income: "#baffdc",
    today: "#ffb69a",
    onToday: "#28150f",
  }),
} as const satisfies Record<AppColorScheme, ReturnType<typeof palette>>;

export type CalendarHeatmapTone = ReturnType<typeof palette>["levels"][number];

export function getCalendarHeatmapPalette(mode: CalendarHeatmapMode, scheme: AppColorScheme) {
  return mode === CalendarHeatmapModes.background ? CalendarHeatmapPalette[scheme] : undefined;
}
