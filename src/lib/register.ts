export type RegisterEntry = {
  id: string;
  date: string;
  amountCents: number;
  cleared: boolean;
  /** Tie-break when two entries share a date. A timestamp keeps the running balance in entry order. */
  order?: string;
};

export type RegisterBalances = {
  currentCents: number;
  projectedCents: number;
  clearedCents: number;
  runningById: Map<string, number>;
};

/**
 * Opening balance counts as cleared cash.
 * Current uses entries dated on or before today.
 * Projected adds later entries that fall before the next payday, then subtracts unpaid bills due before that payday.
 * A missing payday still counts every future entry in the projection.
 */
export function registerBalances(input: {
  openingCents: number;
  asOf: string;
  nextPayDate: string | null;
  entries: RegisterEntry[];
  unpaidBeforePaydayCents: number;
}): RegisterBalances {
  const posted = input.entries.filter((entry) => entry.date <= input.asOf);
  const future = input.entries.filter((entry) => {
    if (entry.date <= input.asOf) return false;
    if (input.nextPayDate && entry.date >= input.nextPayDate) return false;
    return true;
  });
  const sum = (rows: RegisterEntry[]) => rows.reduce((total, entry) => total + entry.amountCents, 0);
  const currentCents = input.openingCents + sum(posted);
  const clearedCents = input.openingCents + sum(posted.filter((entry) => entry.cleared));
  const projectedCents = currentCents + sum(future) - input.unpaidBeforePaydayCents;
  const ordered = input.entries.slice().sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    const byOrder = (a.order ?? "").localeCompare(b.order ?? "");
    if (byOrder !== 0) return byOrder;
    return a.id.localeCompare(b.id);
  });
  let running = input.openingCents;
  const runningById = new Map<string, number>();
  for (const entry of ordered) {
    running += entry.amountCents;
    runningById.set(entry.id, running);
  }
  return { currentCents, projectedCents, clearedCents, runningById };
}
