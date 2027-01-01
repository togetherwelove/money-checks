import { type AppCurrency, CurrencyFormatConfig } from "../constants/currency";
import { resolveDisplayCurrency } from "../lib/currencyPreference";

const CurrencyNumberFormatters = Object.fromEntries(
  Object.entries(CurrencyFormatConfig).map(([currency, config]) => [
    currency,
    new Intl.NumberFormat(config.locale, {
      maximumFractionDigits: config.maximumFractionDigits,
      minimumFractionDigits: config.minimumFractionDigits,
    }),
  ]),
) as Record<AppCurrency, Intl.NumberFormat>;

const KrwEok = { divisor: 100_000_000, label: "억" } as const;
const KrwMan = { divisor: 10_000, label: "만" } as const;
const KrwAxisUnits = [KrwEok, KrwMan, { divisor: 1_000, label: "천" }] as const;
const KRW_COMPACT_FRACTION_DIGITS = 2;
const KrwCompactNumberFormatter = new Intl.NumberFormat(CurrencyFormatConfig.KRW.locale, {
  maximumFractionDigits: KRW_COMPACT_FRACTION_DIGITS,
});

// Keep the displayed magnitude below the next unit boundary, including 99,999,999원.
export function calendarAmountLabels(amount: number, signedAmount: string): string[] {
  const labels = [signedAmount];
  if (amount < KrwMan.divisor) return labels;

  const sign = signedAmount[0];
  const unit = amount >= KrwEok.divisor ? KrwEok : KrwMan;
  const whole = Math.floor(amount / unit.divisor);
  if (unit === KrwEok) {
    const factor = 10 ** KRW_COMPACT_FRACTION_DIGITS;
    const value = Math.floor(amount / (unit.divisor / factor)) / factor;
    if (value !== whole)
      labels.push(`${sign}${KrwCompactNumberFormatter.format(value)}${unit.label}`);
  }
  labels.push(`${sign}${formatCurrencyNumber(whole, "KRW")}${unit.label}`);
  return labels;
}

export function formatCurrency(amount: number, currency = resolveDisplayCurrency()): string {
  const config = CurrencyFormatConfig[currency];
  const amountLabel = CurrencyNumberFormatters[currency].format(amount);

  return `${config.prefix}${amountLabel}${config.suffix}`;
}

export function formatChartAxisCurrency(amount: number): string {
  return formatKrwChartAxisCurrency(amount);
}

export function formatCurrencyNumber(amount: number, currency = resolveDisplayCurrency()): string {
  return CurrencyNumberFormatters[currency].format(amount);
}

function formatKrwChartAxisCurrency(amount: number): string {
  if (amount <= 0) {
    return "0";
  }

  for (let unitIndex = 0; unitIndex < KrwAxisUnits.length; unitIndex += 1) {
    const unit = KrwAxisUnits[unitIndex];
    if (amount < unit.divisor) {
      continue;
    }

    return `${KrwCompactNumberFormatter.format(amount / unit.divisor)}${unit.label}`;
  }

  return formatCurrencyNumber(amount, "KRW");
}
