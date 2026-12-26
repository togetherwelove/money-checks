import { createContext, useContext } from "react";
import { offlineGuides } from "../lib/operations/guides";

export const AppGuidesContext = createContext(offlineGuides);

export function useAppGuides() {
  return useContext(AppGuidesContext);
}
