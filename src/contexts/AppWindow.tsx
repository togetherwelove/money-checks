import type { LayoutRectangle } from "react-native";

export { SafeAreaProvider as AppWindowProvider } from "react-native-safe-area-context";

export function useWindowDivision(): LayoutRectangle | null {
  return null;
}
