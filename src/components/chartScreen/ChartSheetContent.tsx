import { Activity, type PropsWithChildren, type ReactNode } from "react";

// Keep the chart's scroll position and expanded rows when returning from a filtered list.
export function ChartSheetContent({ children, detail }: PropsWithChildren<{ detail: ReactNode }>) {
  return (
    <>
      <Activity mode={detail ? "hidden" : "visible"}>{children}</Activity>
      {detail}
    </>
  );
}
