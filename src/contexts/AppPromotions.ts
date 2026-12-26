import { createContext, useContext } from "react";
import type { AppPromotions } from "../constants/appPromotions";

export const AppPromotionsContext = createContext<AppPromotions | undefined>(undefined);

export function usePromotionCopy() {
  return useContext(AppPromotionsContext);
}
