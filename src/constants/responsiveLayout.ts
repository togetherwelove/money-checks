import { AppLayout } from "./layout";

export const ResponsiveLayout = {
  splitViewMinWidth: 760,
  compactHeight: 600,
  minimumPaneHeight: 160,
  workspaceMaxWidth: AppLayout.pageContentMaxWidth * 2,
  paneGap: AppLayout.screenPadding * 2,
  calendarMaxWidth: 480,
  formMaxWidth: 480,
} as const;
