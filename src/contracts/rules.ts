// GENERATED — do not edit. Source: workos-platform/contracts (run `npm run contracts:sync` there).
/**
 * Business calculations. The backend is authoritative (SQL views implement the same rules and a
 * platform test asserts they agree); apps use these for display of already-loaded records so
 * that every screen and report produces the same figures.
 */
import type { Currency, Deal, Invoice, JournalLine, Money, PipelineStage, Task } from "./domain";

export class CurrencyMismatchError extends Error {
  constructor(a: Currency, b: Currency) { super(`Cannot combine ${a} and ${b} amounts without an exchange rate.`); }
}

export const money = (amountMinor: number, currency: Currency): Money => ({ amountMinor: Math.round(amountMinor), currency });

/** Sum amounts of one currency. Mixing currencies throws rather than producing a wrong total. */
export function sumMoney(items: Money[], currency: Currency): Money {
  let total = 0;
  for (const m of items) {
    if (m.currency !== currency) throw new CurrencyMismatchError(currency, m.currency);
    total += m.amountMinor;
  }
  return { amountMinor: total, currency };
}

/** Group totals per currency (for multi-currency dashboards). */
export function totalsByCurrency(items: Money[]): Money[] {
  const by = new Map<Currency, number>();
  for (const m of items) by.set(m.currency, (by.get(m.currency) ?? 0) + m.amountMinor);
  return [...by.entries()].map(([currency, amountMinor]) => ({ currency, amountMinor }));
}

/** Outstanding = total − paid, never negative. Void, refunded and draft invoices are not receivable. */
export function invoiceOutstanding(inv: Pick<Invoice, "status" | "total" | "paid">): Money {
  if (inv.status === "void" || inv.status === "refunded" || inv.status === "draft") return { ...inv.total, amountMinor: 0 };
  return { ...inv.total, amountMinor: Math.max(0, inv.total.amountMinor - inv.paid.amountMinor) };
}

export interface ReceivablesSummary { paidMinor: number; outstandingMinor: number; overdueMinor: number; currency: Currency }
/** Paid and pending are reported separately, never mixed; computed per currency. */
export function receivablesSummary(invoices: Pick<Invoice, "status" | "total" | "paid">[], currency: Currency): ReceivablesSummary {
  let paid = 0, outstanding = 0, overdue = 0;
  for (const i of invoices) {
    if (i.total.currency !== currency) continue;
    if (i.status === "refunded" || i.status === "void") continue;
    paid += i.paid.amountMinor;
    const o = invoiceOutstanding(i).amountMinor;
    outstanding += o;
    if (i.status === "overdue") overdue += o;
  }
  return { paidMinor: paid, outstandingMinor: outstanding, overdueMinor: overdue, currency };
}

/** An invoice whose due date has passed and that still has an outstanding balance. */
export function isInvoiceOverdue(inv: Pick<Invoice, "status" | "total" | "paid" | "due">, todayISO: string): boolean {
  if (["draft", "void", "refunded", "paid"].includes(inv.status)) return false;
  return invoiceOutstanding(inv).amountMinor > 0 && inv.due.slice(0, 10) < todayISO.slice(0, 10);
}

export interface PipelineTotals { openMinor: number; weightedMinor: number; wonMinor: number; currency: Currency }
/** Weighted value uses the deal's probability, falling back to the stage's. Won/lost are excluded from open. */
export function pipelineTotals(deals: Pick<Deal, "stageId" | "value" | "probability">[], stages: Pick<PipelineStage, "id" | "probability" | "isWon" | "isLost">[], currency: Currency): PipelineTotals {
  const byId = new Map(stages.map((s) => [s.id, s]));
  let open = 0, weighted = 0, won = 0;
  for (const d of deals) {
    if (d.value.currency !== currency) continue;
    const s = byId.get(d.stageId);
    if (!s) continue;
    if (s.isWon) { won += d.value.amountMinor; continue; }
    if (s.isLost) continue;
    open += d.value.amountMinor;
    const p = d.probability ?? s.probability ?? 0;
    weighted += Math.round((d.value.amountMinor * p) / 100);
  }
  return { openMinor: open, weightedMinor: weighted, wonMinor: won, currency };
}

/** A journal entry is postable only when debits equal credits, both are positive, and no line is both or neither. */
export function isBalanced(entry: { lines: JournalLine[] }): boolean {
  if (entry.lines.length < 2) return false;
  let d = 0, c = 0;
  for (const l of entry.lines) {
    if (!Number.isInteger(l.debitMinor) || !Number.isInteger(l.creditMinor)) return false;
    if (l.debitMinor < 0 || l.creditMinor < 0) return false;
    if ((l.debitMinor > 0) === (l.creditMinor > 0)) return false;
    d += l.debitMinor; c += l.creditMinor;
  }
  return d > 0 && d === c;
}

/** Normal balance: assets and expenses increase with debits; the rest with credits. */
export function accountBalance(type: "asset" | "liability" | "equity" | "income" | "expense", debitMinor: number, creditMinor: number): number {
  return type === "asset" || type === "expense" ? debitMinor - creditMinor : creditMinor - debitMinor;
}

export type TaskBucket = "done" | "blocked" | "awaiting_external" | "overdue" | "due_today" | "upcoming" | "no_date";
/**
 * Mutually exclusive, in this precedence. "Today" is the calendar date in the given IANA time zone,
 * so a task due today in Johannesburg is not overdue at 23:00 UTC.
 */
export function taskBucket(t: Pick<Task, "state" | "due">, nowISO: string, timeZone = "UTC"): TaskBucket {
  if (t.state === "done") return "done";
  if (t.state === "blocked") return "blocked";
  if (t.state === "awaiting_external") return "awaiting_external";
  if (!t.due) return "no_date";
  const today = localDate(nowISO, timeZone);
  const due = t.due.length === 10 ? t.due : localDate(t.due, timeZone);
  if (due < today) return "overdue";
  if (due === today) return "due_today";
  return "upcoming";
}

/** YYYY-MM-DD of an instant in a time zone. */
export function localDate(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Budget consumption as a whole percentage, floored (0 when no budget). Same rule as app.check_project_budget. */
export function budgetUsedPct(spent: Money, budget: Money): number {
  if (spent.currency !== budget.currency) throw new CurrencyMismatchError(budget.currency, spent.currency);
  return budget.amountMinor > 0 ? Math.floor((spent.amountMinor * 100) / budget.amountMinor) : 0;
}

export const BUDGET_ALERT_THRESHOLD_PCT = 85;

/** Automation success rate over a window; null when there were no runs (never show 100% for nothing). */
export function successRate(runs: number, failures: number): number | null {
  return runs > 0 ? Math.round(((runs - failures) / runs) * 100) : null;
}
