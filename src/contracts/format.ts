// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/** Formatting shared by both apps so dates, money and numbers read identically everywhere. */
import type { Money } from "./domain";

export const DEFAULT_LOCALE = "en-ZA";
export const DEFAULT_TIME_ZONE = "Africa/Johannesburg";

export interface FormatPrefs { locale?: string; timeZone?: string }

export function formatMoney(m: Money, opts: { compact?: boolean; cents?: boolean } & FormatPrefs = {}): string {
  const digits = opts.compact ? 1 : opts.cents ? 2 : 0;
  return new Intl.NumberFormat(opts.locale ?? DEFAULT_LOCALE, {
    style: "currency", currency: m.currency, notation: opts.compact ? "compact" : "standard",
    minimumFractionDigits: opts.compact ? 0 : digits, maximumFractionDigits: digits,
  }).format(m.amountMinor / 100);
}

const DAY = 86_400_000;
export function daysBetween(fromISO: string, toISO: string): number {
  return Math.floor((Date.parse(toISO.length === 10 ? toISO + "T23:59:59Z" : toISO) - Date.parse(fromISO)) / DAY);
}

export function relativeTime(iso: string, nowISO: string, prefs: FormatPrefs = {}): string {
  const diff = Date.parse(iso) - Date.parse(nowISO);
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(prefs.locale ?? DEFAULT_LOCALE, { numeric: "auto" });
  if (abs < 60_000) return rtf.format(0, "minute");
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), "minute");
  if (abs < DAY) return rtf.format(Math.round(diff / 3_600_000), "hour");
  return rtf.format(Math.round(diff / DAY), "day");
}

/** Date-only values (YYYY-MM-DD) are calendar dates and are never shifted by time zone. */
export function formatDate(iso: string, opts: { withTime?: boolean; withYear?: boolean } & FormatPrefs = {}): string {
  const dateOnly = iso.length === 10;
  return new Intl.DateTimeFormat(opts.locale ?? DEFAULT_LOCALE, {
    day: "numeric", month: "short", ...(opts.withYear ? { year: "numeric" } : {}),
    ...(opts.withTime && !dateOnly ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: dateOnly ? "UTC" : opts.timeZone ?? DEFAULT_TIME_ZONE,
  }).format(new Date(dateOnly ? iso + "T00:00:00Z" : iso));
}

export function formatTime(iso: string, prefs: FormatPrefs = {}): string {
  return new Intl.DateTimeFormat(prefs.locale ?? DEFAULT_LOCALE, { hour: "2-digit", minute: "2-digit", timeZone: prefs.timeZone ?? DEFAULT_TIME_ZONE }).format(new Date(iso));
}

export const pct = (n: number) => `${Math.round(n)}%`;
export const formatNumber = (n: number, prefs: FormatPrefs = {}) => new Intl.NumberFormat(prefs.locale ?? DEFAULT_LOCALE).format(n);

/** Parse a user-typed decimal amount ("1 234,50" or "1234.50") to minor units; null if invalid. */
export function parseAmountToMinor(input: string): number | null {
  const s = input.replace(/[\s ]/g, "").replace(/,(\d{1,2})$/, ".$1").replace(/,/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.replace("-", "").split(".");
  const minor = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  return s.startsWith("-") ? -minor : minor;
}
