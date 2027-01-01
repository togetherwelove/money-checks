import type { ReportCategoryFilter } from "../constants/allEntries";
import type { LedgerAppScreen } from "../types/app";

export type SignedInStackScreen = Exclude<LedgerAppScreen, "entry">;
export type HomeSheetScreen = "charts" | "assets";

export function isHomeSheetScreen(screen: string): screen is HomeSheetScreen {
  return screen === "charts" || screen === "assets";
}

export type SignedInStackParamList = {
  assets: undefined;
  account: undefined;
  "all-entries":
    | { reportCategoryFilter?: ReportCategoryFilter; autoFocusSearch?: boolean }
    | undefined;
  "all-menu": undefined;
  "app-settings": undefined;
  "calendar-heatmap": undefined;
  calendar: undefined;
  charts: { reportCategoryFilter?: ReportCategoryFilter } | undefined;
  "chatgpt-connection": undefined;
  "contact-support": undefined;
  help: undefined;
  "help-faq": undefined;
  "notification-settings": undefined;
  "payment-notifications": undefined;
  subscription: undefined;
  share: undefined;
  support: undefined;
};

export function isSignedInStackScreen(value: string | undefined): value is SignedInStackScreen {
  if (!value) {
    return false;
  }

  return (
    isHomeSheetScreen(value) ||
    value === "account" ||
    value === "all-entries" ||
    value === "all-menu" ||
    value === "app-settings" ||
    value === "calendar-heatmap" ||
    value === "calendar" ||
    value === "chatgpt-connection" ||
    value === "contact-support" ||
    value === "help" ||
    value === "help-faq" ||
    value === "notification-settings" ||
    value === "payment-notifications" ||
    value === "subscription" ||
    value === "share" ||
    value === "support"
  );
}
