import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { AppSettingsCopy } from "../constants/appSettings";
import { sheetCloseOptions } from "./sheetHeaderActions";

export function calendarHeatmapSheetOptions(onClose: () => void): NativeStackNavigationOptions {
  return {
    presentation: "formSheet",
    animation: "slide_from_bottom",
    sheetAllowedDetents: "fitToContents",
    sheetGrabberVisible: true,
    headerBackVisible: false,
    gestureEnabled: true,
    ...sheetCloseOptions(AppSettingsCopy.heatmapClose, onClose),
  };
}
