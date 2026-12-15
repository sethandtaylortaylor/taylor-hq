export type BillStatus = "unpaid" | "scheduled" | "paid" | "skipped";

export type CashflowInput = {
  asOf: string;
  accounts: { balanceCents: number; isCashflow: boolean }[];
  paychecks: {
    expectedDate: string;
    expectedCents: number;
    status: "expected" | "received" | "missed";
  }[];
  billPayments: {
    dueDate: string;
    amountCents: number;
    status: BillStatus;
    name?: string;
    variable?: boolean;
  }[];
  budgets: { plannedCents: number; spentCents: number; group: string }[];
};

export type CashLine = { dueDate: string; amountCents: number; name?: string; variable?: boolean };

export type CashflowResult = {
  availableCents: number;
  nextPayDate: string | null;
  followingPayDate: string | null;
  daysUntilPayday: number | null;
  billsBeforePayCents: number;
  billsBeforePay: CashLine[];
  committedCents: number;
  leftToSpendCents: number;
  perDayCents: number | null;
  nextPeriod: {
    inflowCents: number;
    outflowCents: number;
    gapCents: number;
    shortfall: boolean;
    bills: CashLine[];
  } | null;
};

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

const OPEN = new Set<BillStatus>(["unpaid", "scheduled"]);

/**
 * Paycheck-to-paycheck math. Bills due strictly before the next paycheck
 * (overdue included) count once in the current period. A bill due on payday
 * counts in the next period. Variable bills use their estimate (`amountCents`).
 * Committed envelopes are essential + giving, remaining planned minus spent.
 */
export function cashflow(input: CashflowInput): CashflowResult {
  const availableCents = sum(
    input.accounts.filter((account) => account.isCashflow).map((account) => account.balanceCents),
  );
  const upcoming = input.paychecks
    .filter((paycheck) => paycheck.status === "expected" && paycheck.expectedDate > input.asOf)
    .slice()
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate));
  const nextDate = upcoming[0]?.expectedDate ?? null;
  const onNext = nextDate ? upcoming.filter((paycheck) => paycheck.expectedDate === nextDate) : [];
  const next = onNext[0] ?? null;
  const following = upcoming.find((paycheck) => paycheck.expectedDate !== nextDate) ?? null;
  const nextInflowCents = onNext.reduce((total, paycheck) => total + paycheck.expectedCents, 0);
  const open = input.billPayments.filter((bill) => OPEN.has(bill.status));
  const billsBefore = next ? open.filter((bill) => bill.dueDate < next.expectedDate) : open.slice();
  const billsBeforePayCents = sum(billsBefore.map((bill) => bill.amountCents));
  const committedCents = sum(
    input.budgets
      .filter((budget) => budget.group === "essential" || budget.group === "giving")
      .map((budget) => Math.max(0, budget.plannedCents - budget.spentCents)),
  );
  const leftToSpendCents = availableCents - billsBeforePayCents - committedCents;
  const daysUntilPayday = next ? daysBetween(input.asOf, next.expectedDate) : null;
  const perDayCents =
    daysUntilPayday == null ? null : daysUntilPayday > 0 ? Math.round(leftToSpendCents / daysUntilPayday) : leftToSpendCents;

  let nextPeriod: CashflowResult["nextPeriod"] = null;
  if (next) {
    const bills = open.filter((bill) => {
      if (bill.dueDate < next.expectedDate) return false;
      if (following && bill.dueDate >= following.expectedDate) return false;
      return true;
    });
    const outflowCents = sum(bills.map((bill) => bill.amountCents));
    const inflowCents = nextInflowCents;
    const gapCents = inflowCents - outflowCents;
    nextPeriod = { inflowCents, outflowCents, gapCents, shortfall: gapCents < 0, bills };
  }

  return {
    availableCents,
    nextPayDate: next?.expectedDate ?? null,
    followingPayDate: following?.expectedDate ?? null,
    daysUntilPayday,
    billsBeforePayCents,
    billsBeforePay: billsBefore,
    committedCents,
    leftToSpendCents,
    perDayCents,
    nextPeriod,
  };
}
