import { CurrencyUnitLabels, DefaultCurrency } from "../../constants/currency";
import { FooterTabBarUi } from "../../constants/menu";
import { AppMessages } from "../../constants/messages";
import type { CalendarDay } from "../../types/ledger";
import { formatAmountNumber } from "../../utils/amount";
import { formatSelectedDateWithYear } from "../../utils/calendar";

export function calendarDayLabels(day: CalendarDay) {
  const income = day.income > 0 ? formatAmountNumber(day.income) : "";
  const expense = day.expense > 0 ? formatAmountNumber(day.expense) : "";
  const unit = CurrencyUnitLabels[DefaultCurrency];
  let accessibilityLabel = formatSelectedDateWithYear(day.isoDate);
  if (day.isToday) accessibilityLabel = `${FooterTabBarUi.todayLabel}, ${accessibilityLabel}`;
  if (income) accessibilityLabel += `, ${AppMessages.summaryIncome} ${income}${unit}`;
  if (expense) accessibilityLabel += `, ${AppMessages.summaryExpense} ${expense}${unit}`;
  return { income, expense, accessibilityLabel };
}
