import { addDaysYmd, stepPayDate } from "@/lib/schedule";

export type StoredPaycheck = {
  id: string;
  incomeSourceId: string;
  date: string;
  amountCents: number;
  status: "expected" | "received" | "missed";
};

export type PaySource = {
  id: string;
  name: string;
  amountCents: number;
  rrule: string;
  dtstart: string;
  who: string;
};

export type UpcomingPay = {
  id: string | null;
  incomeSourceId: string;
  name: string;
  who: string;
  date: string;
  amountCents: number;
  oneOff: boolean;
};

export type TimelineRow = {
  id: string;
  date: string;
  name: string;
  amountCents: number;
  kind: "paycheck" | "bill" | "deposit";
  balanceCents: number;
  lowest: boolean;
};

export type Forecast = {
  currentCents: number;
  lowestCents: number;
  nextPayDate: string | null;
  nextPayCents: number;
  onPaydayCents: number | null;
  monthEndCents: number;
  warning: boolean;
  timeline: TimelineRow[];
};

/** In and out for one register month. Out is a positive number of cents that left. */
export function monthMovement(amounts: number[]): { inCents: number; outCents: number } {
  let inCents = 0;
  let outCents = 0;
  for (const amount of amounts) {
    if (amount > 0) inCents += amount;
    else outCents += Math.abs(amount);
  }
  return { inCents, outCents };
}

export function monthEnd(ymd: string): string {
  const [year, month] = ymd.split("-").map(Number);
  const last = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
}

/**
 * Expected paychecks from today through `until`, including dates the schedule
 * implies that do not have a row yet. A missed row removes that date.
 * A one-off source (`FREQ=ONCE`) contributes only its stored expected rows.
 */
export function upcomingPaychecks(sources: PaySource[], stored: StoredPaycheck[], from: string, until: string): UpcomingPay[] {
  const result: UpcomingPay[] = [];
  for (const source of sources) {
    const rows = stored.filter((row) => row.incomeSourceId === source.id);
    const byDate = new Map(rows.map((row) => [row.date, row]));
    if (source.rrule === "FREQ=ONCE") {
      for (const row of rows) {
        if (row.status === "expected" && row.date > from && row.date <= until) {
          result.push(toUpcoming(source, row.date, row.amountCents, row.id, true));
        }
      }
      continue;
    }
    const dates = new Set<string>();
    const earliest = rows.map((row) => row.date).sort()[0];
    let walk = earliest && source.dtstart <= earliest ? earliest : source.dtstart;
    const recent = addDaysYmd(from, -40);
    for (let guard = 0; guard < 80 && walk < recent; guard += 1) {
      const next = stepPayDate(walk, source.rrule);
      if (!next || next <= walk) break;
      walk = next;
    }
    for (let guard = 0; guard < 16 && walk <= until; guard += 1) {
      dates.add(walk);
      const next = stepPayDate(walk, source.rrule);
      if (!next || next <= walk) break;
      walk = next;
    }
    for (const row of rows) dates.add(row.date);
    for (const date of dates) {
      if (date <= from || date > until) continue;
      const row = byDate.get(date);
      if (row && row.status !== "expected") continue;
      result.push(toUpcoming(source, date, row?.amountCents ?? source.amountCents, row?.id ?? null, false));
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

function toUpcoming(source: PaySource, date: string, amountCents: number, id: string | null, oneOff: boolean): UpcomingPay {
  return { id, incomeSourceId: source.id, name: source.name, who: source.who, date, amountCents, oneOff };
}

export function buildForecast(input: {
  asOf: string;
  currentCents: number;
  horizon: string;
  monthEnd: string;
  paychecks: { id: string; date: string; amountCents: number; status: "expected" | "received" | "missed"; name: string }[];
  bills: { id: string; date: string; amountCents: number; status: string; name: string }[];
  deposits: { id: string; date: string; amountCents: number; name: string }[];
}): Forecast {
  const expected = input.paychecks
    .filter((paycheck) => paycheck.status === "expected" && paycheck.date > input.asOf)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextPayDate = expected[0]?.date ?? null;
  const nextPayCents = nextPayDate ? expected.filter((paycheck) => paycheck.date === nextPayDate).reduce((total, paycheck) => total + paycheck.amountCents, 0) : 0;
  const openBills = input.bills.filter((bill) => bill.status === "unpaid" || bill.status === "scheduled");
  const billsBefore = nextPayDate ? openBills.filter((bill) => bill.date < nextPayDate) : openBills.filter((bill) => bill.date <= input.horizon);
  const lowestCents = input.currentCents - billsBefore.reduce((total, bill) => total + bill.amountCents, 0);
  const onPaydayCents = nextPayDate ? lowestCents + nextPayCents : null;
  const payInMonth = expected.filter((paycheck) => paycheck.date <= input.monthEnd).reduce((total, paycheck) => total + paycheck.amountCents, 0);
  const depositsInMonth = input.deposits.filter((deposit) => deposit.date > input.asOf && deposit.date <= input.monthEnd).reduce((total, deposit) => total + deposit.amountCents, 0);
  const billsInMonth = openBills.filter((bill) => bill.date <= input.monthEnd).reduce((total, bill) => total + bill.amountCents, 0);
  const monthEndCents = input.currentCents + payInMonth + depositsInMonth - billsInMonth;

  const events: { id: string; date: string; name: string; amountCents: number; kind: TimelineRow["kind"] }[] = [];
  for (const bill of openBills) {
    if (bill.date <= input.horizon) events.push({ id: bill.id, date: bill.date, name: bill.name, amountCents: -Math.abs(bill.amountCents), kind: "bill" });
  }
  for (const paycheck of expected) {
    if (paycheck.date <= input.horizon) events.push({ id: paycheck.id, date: paycheck.date, name: paycheck.name, amountCents: paycheck.amountCents, kind: "paycheck" });
  }
  for (const deposit of input.deposits) {
    if (deposit.date > input.asOf && deposit.date <= input.horizon) events.push({ id: deposit.id, date: deposit.date, name: deposit.name, amountCents: deposit.amountCents, kind: "deposit" });
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "bill" ? 1 : 0) - (b.kind === "bill" ? 1 : 0));
  let running = input.currentCents;
  const timeline: TimelineRow[] = events.map((event) => {
    running += event.amountCents;
    return { ...event, balanceCents: running, lowest: false };
  });
  const low = timeline.reduce((min, row) => Math.min(min, row.balanceCents), input.currentCents);
  for (const row of timeline) row.lowest = row.balanceCents === low && timeline.length > 0;
  const warning = lowestCents < 0 || (onPaydayCents != null && onPaydayCents < 0) || monthEndCents < 0;
  return { currentCents: input.currentCents, lowestCents, nextPayDate, nextPayCents, onPaydayCents, monthEndCents, warning, timeline };
}

export function forecastHorizon(asOf: string, weeks: number): string {
  return addDaysYmd(asOf, weeks * 7);
}
