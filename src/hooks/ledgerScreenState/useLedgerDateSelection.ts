import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import { getMonthKey, parseIsoDate, startOfMonth, toIsoDate } from "../../utils/calendar";

export function useLedgerDateSelection(setVisibleMonth: Dispatch<SetStateAction<Date>>) {
  const [selectedDate, setSelectedDate] = useState(() => toIsoDate(new Date()));
  const handleSelectDate = useCallback(
    (isoDate: string) => {
      const nextMonth = startOfMonth(parseIsoDate(isoDate));
      setVisibleMonth((currentMonth) =>
        getMonthKey(currentMonth) === getMonthKey(nextMonth) ? currentMonth : nextMonth,
      );
      setSelectedDate(isoDate);
    },
    [setVisibleMonth],
  );

  return { selectedDate, handleSelectDate };
}
