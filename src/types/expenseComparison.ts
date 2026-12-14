import type { Animated } from "react-native";

export type ComparisonColor = string | Animated.AnimatedInterpolation<string>;

export type CumulativeExpenseDay = {
  date: string;
  amount: number;
};

export type DailyExpenseComparison = {
  current: CumulativeExpenseDay[];
  previous: CumulativeExpenseDay[];
};
