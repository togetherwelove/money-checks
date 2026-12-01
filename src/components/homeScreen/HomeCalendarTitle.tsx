import type { ReactNode } from "react";
import type { MonthOffset } from "../monthCalendarPager/monthCalendarPagerTypes";

export type HomeCalendarTitleProps = {
  children: ReactNode;
  monthLabel: string;
  onMoveMonth: (offset: MonthOffset) => void;
  onToday: () => void;
};

export function HomeCalendarTitle({ children }: HomeCalendarTitleProps) {
  return <>{children}</>;
}
