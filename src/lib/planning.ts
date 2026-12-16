export type Allocation = { id: string; name: string; planned: number; spent: number };
export type Movement = { payee: string; date: string; amount: number; category: string | null; id: string };

export function monthPlan(
  limits: Omit<Allocation, "spent">[],
  entries: Movement[],
  today: string,
  expected: number,
) {
  const rows = limits.map((l) => ({ ...l, spent: 0 }));
  const index = new Map(rows.map((r) => [r.id, r]));
  const outside: Movement[] = [];
  let received = 0,
    spent = 0;
  for (const entry of entries) {
    if (entry.date > today) continue;
    if (entry.amount >= 0) {
      received += entry.amount;
      continue;
    }
    spent -= entry.amount;
    const row = entry.category && index.get(entry.category);
    if (row) row.spent -= entry.amount;
    else outside.push(entry);
  }
  const planned = rows.reduce((n, r) => n + r.planned, 0);
  const unplanned = outside.reduce((n, t) => n - t.amount, 0);
  const over = rows.reduce((n, r) => n + Math.max(0, r.spent - r.planned), 0);
  return {
    rows,
    received,
    expected,
    spent,
    planned,
    unplanned,
    over,
    outside,
    unassigned: received + expected - planned - unplanned - over,
  };
}

export function reallocate(from: number, to: number, spent: number, cents: number) {
  if (
    ![from, to, spent, cents, to + cents].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    !cents ||
    from - spent < cents
  )
    return null;
  return [from - cents, to + cents] as const;
}
