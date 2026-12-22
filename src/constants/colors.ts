import { DarkChartColors, DarkColors, LightChartColors, LightColors } from "./colorPalettes";
import { getAppColorScheme } from "../lib/appTheme";

export function getAppColors(scheme = getAppColorScheme()) {
  return scheme === "dark" ? DarkColors : LightColors;
}

export function getAppChartColors() {
  return getAppColorScheme() === "dark" ? DarkChartColors : LightChartColors;
}
