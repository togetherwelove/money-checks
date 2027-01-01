import { AnnualReportCopy } from "../constants/annualReport";
import { AllMenuCopy, AllMenuIcons } from "../constants/allMenu";
import { MenuCopy } from "../constants/menu";
import type { LedgerAppScreen } from "../types/app";
import type { CategoryIconName } from "../types/category";
import { getAppScreenLabel } from "./appScreenLabels";

export type AppMenuAction = "annual-report-download" | "contact-support";

type AppMenuItemDisplay = {
  icon?: CategoryIconName | typeof AllMenuIcons.excelExport;
  label: string;
  description?: string;
  disabled?: boolean;
  hasBadge?: boolean;
};

export type AppMenuNavigationItem = AppMenuItemDisplay & {
  targetScreen: Exclude<
    LedgerAppScreen,
    "all-entries" | "all-menu" | "calendar" | "charts" | "entry" | "assets"
  >;
};

export type AppMenuActionItem = AppMenuItemDisplay & {
  action: AppMenuAction;
};

export type AppMenuItem = AppMenuActionItem | AppMenuNavigationItem;

export type AppMenuSection = {
  items: AppMenuItem[];
  label: string;
};

export function getAppMenuItemId(item: AppMenuItem): string {
  return "targetScreen" in item ? item.targetScreen : item.action;
}

export const AllMenuSubscriptionItem: AppMenuNavigationItem = {
  icon: "credit-card",
  label: getAppScreenLabel("subscription"),
  targetScreen: "subscription",
};

export function buildAllMenuSections(
  options: {
    showAnnualReportDownload?: boolean;
    hasSharedLedgerNotifications?: boolean;
    showPayments?: boolean;
  } = {},
): AppMenuSection[] {
  const accountItems: AppMenuItem[] = [
    {
      icon: "user",
      label: AllMenuCopy.account,
      targetScreen: "account",
    },
    {
      icon: "users",
      label: getAppScreenLabel("share"),
      targetScreen: "share",
      hasBadge: options.hasSharedLedgerNotifications,
    },
  ];
  const reportItems: AppMenuItem[] = [];
  if (options.showAnnualReportDownload) {
    reportItems.push({
      action: "annual-report-download",
      icon: AllMenuIcons.excelExport,
      label: AnnualReportCopy.headerAccessibilityLabel,
      description: AnnualReportCopy.exportAdNotice,
    });
  }

  return [
    {
      label: MenuCopy.sections.account,
      items: accountItems,
    },
    ...(reportItems.length ? [{ label: MenuCopy.sections.ledger, items: reportItems }] : []),
    {
      label: MenuCopy.sections.settings,
      items: [
        { icon: "sliders", label: getAppScreenLabel("app-settings"), targetScreen: "app-settings" },
        {
          icon: "bell",
          label: getAppScreenLabel("notification-settings"),
          targetScreen: "notification-settings",
        },
        ...(options.showPayments
          ? [
              {
                icon: "credit-card",
                label: getAppScreenLabel("payment-notifications"),
                targetScreen: "payment-notifications",
              } as const,
            ]
          : []),
      ],
    },
    {
      label: MenuCopy.sections.support,
      items: [
        {
          icon: "help-circle",
          label: getAppScreenLabel("help"),
          targetScreen: "help",
        },
        {
          icon: "mail",
          label: getAppScreenLabel("contact-support"),
          action: "contact-support",
        },
      ],
    },
  ];
}

export function groupAppMenuItems(items: AppMenuItem[]) {
  const groups: { key: string; items: AppMenuItem[]; description?: string }[] = [];
  for (const item of items) {
    const previous = groups[groups.length - 1];
    if (!item.description && previous && !previous.description) previous.items.push(item);
    else groups.push({ key: getAppMenuItemId(item), items: [item], description: item.description });
  }
  return groups;
}
