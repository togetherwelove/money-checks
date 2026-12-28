import appBrand from "../../app-brand.json";
import { FixedColors } from "./fixedColors";

export const LightColors = {
  appIconBackground: FixedColors.appIconBackground,
  // Surfaces and component backgrounds.
  background: FixedColors.white,
  screenBackground: FixedColors.white,
  adBackground: FixedColors.white,
  surface: FixedColors.white,
  surfaceStrong: "#eef1f0",
  surfaceMuted: "#f7f8f7",
  assetTint: "#f2f7f4",
  debtTint: "#fcf4f1",
  // Brand actions and transaction/status semantics.
  primary: "#235347",
  switchTrackOn: "#235347",
  switchTrackOff: "#d9dfdc",
  accent: "#c96c50",
  income: "#198754",
  success: "#3CB371",
  expense: "#b8543c",
  expenseSoft: "#fbe8e2",
  calendarExpenseHighlight: "#aa4029",
  clipboardBackground: "#f4faf7",
  clipboardBorder: "#cfdfd7",
  clipboardIncome: "#178050",
  onCalendarExpenseHighlight: FixedColors.white,
  calendarToday: "#d32f2f",
  // Foregrounds specify the surface they are intended to appear on.
  text: "#1f2a28",
  mutedText: "#5f6d68",
  mutedStrongText: "#788680",
  neutralChart: "#737373",
  onPrimary: FixedColors.white,
  onInverseSurface: FixedColors.white,
  border: "#d9dfdc",
  capsuleSurface: "#fafbfa",
  floatingPanelSurface: "#fafbfa",
  floatingControlSurface: "rgba(250, 251, 250, 0.94)",
  floatingToolbarSurface: "rgba(238, 241, 240, 0.90)",
  menuOverlay: "rgba(31, 42, 40, 0.08)",
  transparent: FixedColors.transparent,
  overlay: "rgba(31, 42, 40, 0.18)",
  loadingPanelOverlay: "rgba(255, 255, 255, 0.88)",
} as const;

export const LightChartColors = [
  LightColors.primary,
  LightColors.accent,
  "#d7a44a",
  "#6d8b74",
  "#8f6f95",
  "#4f759b",
] as const;

export type ThemeColors = { [Key in keyof typeof LightColors]: string };

const darkIncome = "#68cf99";

export const DarkColors: ThemeColors = {
  ...LightColors,
  background: appBrand.darkScreenBackground,
  screenBackground: appBrand.darkScreenBackground,
  adBackground: "#1b2420",
  surface: "#1b2420",
  surfaceStrong: "#2b3731",
  surfaceMuted: "#202a25",
  assetTint: "#1b3026",
  debtTint: "#34251f",
  primary: "#8dccb5",
  switchTrackOn: "#4f8f78",
  switchTrackOff: "#3b4541",
  onPrimary: "#10281f",
  onInverseSurface: appBrand.darkScreenBackground,
  accent: "#e89b80",
  income: darkIncome,
  success: darkIncome,
  expense: "#f09b82",
  expenseSoft: "#3c2822",
  calendarExpenseHighlight: "#f49f84",
  clipboardBackground: "#1b2e27",
  clipboardBorder: "#345348",
  clipboardIncome: darkIncome,
  onCalendarExpenseHighlight: "#271813",
  calendarToday: "#ff6262",
  text: "#edf3ef",
  mutedText: "#b0beb6",
  mutedStrongText: "#9baba2",
  neutralChart: "#a3a3a3",
  border: "#3a4941",
  capsuleSurface: "#243029",
  floatingPanelSurface: "#243029",
  floatingControlSurface: "rgba(43, 55, 49, 0.90)",
  floatingToolbarSurface: "rgba(43, 55, 49, 0.90)",
  menuOverlay: "rgba(237, 243, 239, 0.08)",
  overlay: "rgba(0, 0, 0, 0.55)",
  loadingPanelOverlay: "rgba(18, 24, 22, 0.88)",
};

export const DarkChartColors = [
  DarkColors.primary,
  DarkColors.accent,
  "#e1bb6b",
  "#99bda0",
  "#bb9ac1",
  "#89afd1",
] as const;
