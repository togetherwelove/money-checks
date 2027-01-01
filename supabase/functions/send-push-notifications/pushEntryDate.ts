// Ledger dates are calendar days. The Edge runtime's UTC day changes nine hours after Seoul's.
const seoulDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const isoDay = /^\d{4}-\d{2}-\d{2}$/;

function isLedgerDay(value: unknown): value is string {
  if (typeof value !== "string" || !isoDay.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function pushEntryDateLabel(start?: string, end = start, now = new Date()): string {
  if (!isLedgerDay(start) || !isLedgerDay(end) || end < start) return "";
  const today = seoulDay.format(now);
  if (start === today && end === today) return "";

  const label = (date: string) => {
    const [year, month, day] = date.split("-");
    const yearLabel = today.startsWith(`${year}-`) ? "" : `${year}년 `;
    return `${yearLabel}${Number(month)}월 ${Number(day)}일`;
  };
  return start === end ? label(start) : `${label(start)}~${label(end)}`;
}
