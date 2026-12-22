import { useFoldSignals } from "@jusev/react-native-fold";
import { createContext, type PropsWithChildren, useContext } from "react";
import type { LayoutRectangle } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const WindowDivision = createContext<LayoutRectangle | null>(null);

export function AppWindowProvider({ children }: PropsWithChildren) {
  const { fold } = useFoldSignals();
  return (
    <SafeAreaProvider>
      <WindowDivision.Provider value={fold}>{children}</WindowDivision.Provider>
    </SafeAreaProvider>
  );
}

export function useWindowDivision() {
  return useContext(WindowDivision);
}
