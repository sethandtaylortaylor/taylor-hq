import { describe, expect, it } from "vitest";
import { cashflow } from "@/lib/cashflow";
import { formatCents, friendlyDate, friendlyPayday, weekdayDate } from "@/lib/format";
import { eventsToIcs } from "@/lib/ics";
import { logEvent } from "@/lib/logger";
import { describeQuickAdd, parseQuickAdd } from "@/lib/parser";
import { buildForecast, monthEnd, monthMovement, upcomingPaychecks } from "@/lib/forecast";
import { registerBalances } from "@/lib/register";
import { rotationAssignee } from "@/lib/schedule";
import { hideCard, parseHomeCards, rankHomeCards } from "@/lib/ranking";
import {
  expandEvent,
  formatFloatingDate,
  formatWallClock,
  nextAfterCompletion,
  nextFixedDue,
  type EventSeries,
} from "@/lib/recurrence";
import { buildDigest, digestIsDue, inQuietHours, planReminder } from "@/lib/reminders";
import { zipStore } from "@/lib/zip";

const ZONE = "America/Chicago";

describe("cashflow", () => {
  const result = cashflow({
    asOf: "2026-12-13",
    accounts: [
      { balanceCents: 184_000, isCashflow: true },
      { balanceCents: 50_000, isCashflow: false },
    ],
    paychecks: [
      { expectedDate: "2026-12-18", expectedCents: 220_000, status: "expected" },
      { expectedDate: "2027-01-01", expectedCents: 220_000, status: "expected" },
    ],
    billPayments: [
      { name: "Electric", dueDate: "2026-12-10", amountCents: 14_600, status: "unpaid" },
      { name: "Water", dueDate: "2026-12-16", amountCents: 6_200, status: "unpaid" },
      { name: "Phone estimate", dueDate: "2026-12-17", amountCents: 1_000, status: "unpaid", variable: true },
      { name: "Rent", dueDate: "2026-12-18", amountCents: 180_000, status: "unpaid" },
      { name: "Insurance", dueDate: "2026-12-28", amountCents: 24_700, status: "unpaid" },
      { name: "Car", dueDate: "2026-12-30", amountCents: 20_000, status: "unpaid" },
      { name: "Already paid", dueDate: "2026-12-11", amountCents: 9_999, status: "paid" },
    ],
    budgets: [
      { group: "essential", plannedCents: 18_000, spentCents: 0 },
      { group: "giving", plannedCents: 2_000, spentCents: 2_000 },
      { group: "lifestyle", plannedCents: 8_000, spentCents: 0 },
    ],
  });

  it("matches the hand-computed fixture to the cent", () => {
    // available 184000
    // unpaid before payday: 14600 + 6200 + 1000 variable estimate = 21800 (overdue electric once; paid bill ignored)
    // rent is due on payday, so it is not in the current period
    // committed essential+giving remaining: 18000 + 0 = 18000 (lifestyle excluded)
    // left = 184000 - 21800 - 18000 = 144200
    expect(result.billsBeforePayCents).toBe(21_800);
    expect(result.billsBeforePay.map((bill) => bill.name)).toEqual(["Electric", "Water", "Phone estimate"]);
    expect(result.committedCents).toBe(18_000);
    expect(result.leftToSpendCents).toBe(144_200);
    expect(result.daysUntilPayday).toBe(5);
    expect(result.perDayCents).toBe(28_840);
    expect(result.nextPeriod?.inflowCents).toBe(220_000);
    expect(result.nextPeriod?.outflowCents).toBe(224_700);
    expect(result.nextPeriod?.gapCents).toBe(-4_700);
    expect(result.nextPeriod?.shortfall).toBe(true);
    expect(result.nextPeriod?.bills.map((bill) => bill.name)).toEqual(["Rent", "Insurance", "Car"]);
    expect(formatCents(-4_700, { dropZeroCents: true })).toBe("−$47");
  });
});

describe("recurrence and time zones", () => {
  const series: EventSeries = {
    id: "evt-practice",
    title: "Practice",
    notes: null,
    location: "Field",
    category: "sports",
    allDay: false,
    startsAt: "2026-03-03T23:30:00.000Z",
    endsAt: "2026-03-04T00:30:00.000Z",
    startDate: null,
    endDate: null,
    timeZone: ZONE,
    rrule: "FREQ=WEEKLY;BYDAY=TU,TH",
    exdates: [],
    memberIds: ["judah"],
    overrides: [],
  };

  it("keeps 5:30 PM across the 2026 DST changes", () => {
    const hits = expandEvent(series, new Date("2026-03-01T00:00:00Z"), new Date("2026-03-20T00:00:00Z"));
    const labels = hits.map((hit) => formatWallClock(hit.startsAt!, ZONE));
    expect(labels.length).toBeGreaterThanOrEqual(4);
    expect(labels.every((label) => label === "5:30 PM")).toBe(true);
    const march10 = hits.find((hit) => formatWallClock(hit.startsAt!, "UTC").length > 0 && hit.startsAt!.startsWith("2026-03-10"));
    expect(march10).toBeTruthy();
    expect(formatWallClock(march10!.startsAt!, "America/New_York")).toBe("6:30 PM");
    expect(formatWallClock(hits[0]!.startsAt!, "America/New_York")).toBe("6:30 PM");
  });

  it("changes only one occurrence when that event is overridden", () => {
    const hits = expandEvent(series, new Date("2026-03-01T00:00:00Z"), new Date("2026-03-20T00:00:00Z"));
    const target = hits[1]!;
    const edited = expandEvent(
      {
        ...series,
        overrides: [
          {
            originalStart: target.originalStart!,
            isCancelled: false,
            title: "Practice moved",
            startsAt: new Date(new Date(target.startsAt!).getTime() + 3_600_000).toISOString(),
            endsAt: new Date(new Date(target.endsAt!).getTime() + 3_600_000).toISOString(),
            location: null,
            notes: null,
          },
        ],
      },
      new Date("2026-03-01T00:00:00Z"),
      new Date("2026-03-20T00:00:00Z"),
    );
    expect(edited.filter((hit) => hit.title === "Practice moved")).toHaveLength(1);
    expect(edited.filter((hit) => hit.title === "Practice").length).toBe(hits.length - 1);
  });

  it("does not shift an all-day date", () => {
    const allDay = expandEvent(
      {
        ...series,
        allDay: true,
        startsAt: null,
        endsAt: null,
        startDate: "2026-03-10",
        endDate: "2026-03-11",
        rrule: null,
      },
      new Date("2026-03-09T12:00:00Z"),
      new Date("2026-03-12T12:00:00Z"),
    );
    expect(allDay).toHaveLength(1);
    expect(allDay[0]!.startDate).toBe("2026-03-10");
    expect(formatFloatingDate("2026-03-10")).toContain("Mar 10");
  });

  it("advances chores in both modes", () => {
    expect(nextFixedDue("FREQ=WEEKLY;BYDAY=TU", "2026-03-03")).toBe("2026-03-10");
    expect(nextFixedDue("FREQ=WEEKLY;BYDAY=TU", "2026-03-03")).toBe("2026-03-10");
    expect(nextAfterCompletion("FREQ=MONTHLY;INTERVAL=3", "2026-03-01")).toBe("2026-06-01");
  });
});

function membersBase() {
  return [
    { id: "judah", displayName: "Judah" },
    { id: "taylor", displayName: "Taylor" },
  ];
}

describe("quick add parser", () => {
  const members = membersBase();
  const now = new Date("2026-12-13T18:00:00Z");

  it("turns Tue 5:30 practice @Judah into a Tuesday 5:30 PM event", () => {
    const parsed = parseQuickAdd("Tue 5:30 practice @Judah", { now, timeZone: ZONE, members });
    expect(parsed.kind).toBe("event");
    expect(parsed.title).toBe("Practice");
    expect(parsed.memberName).toBe("Judah");
    expect(parsed.date).toBe("2026-12-15");
    expect(parsed.hour).toBe(17);
    expect(parsed.minute).toBe(30);
    expect(formatWallClock(parsed.startsAt!, ZONE)).toBe("5:30 PM");
  });

  it("reads repeat phrases and the preview matches the parse", () => {
    const members = [...membersBase(), { id: "zayn", displayName: "Zayn" }];
    const practice = parseQuickAdd("every Tue 5:30 practice @Judah", { now, timeZone: ZONE, members });
    expect(practice.kind).toBe("event");
    expect(practice.title).toBe("Practice");
    expect(practice.rrule).toBe("FREQ=WEEKLY;BYDAY=TU");
    expect(practice.date).toBe("2026-12-15");
    expect(describeQuickAdd(practice)).toBe("Event · Practice · Tue, Dec 15, 5:30 PM · every Tue · Judah");
    const rent = parseQuickAdd("rent $1200 monthly on the 1st", { now, timeZone: ZONE, members });
    expect(rent.kind).toBe("bill");
    expect(rent.title).toBe("Rent");
    expect(rent.amountCents).toBe(120000);
    expect(rent.rrule).toBe("FREQ=MONTHLY;BYMONTHDAY=1");
    expect(rent.date).toBe("2027-01-01");
    expect(describeQuickAdd(rent)).toContain("Bill · Rent");
    expect(describeQuickAdd(rent)).toContain("$1,200");
    const trash = parseQuickAdd("trash weekly @Zayn", { now, timeZone: ZONE, members });
    expect(trash.kind).toBe("task");
    expect(trash.title).toBe("Trash");
    expect(trash.rrule).toBe("FREQ=WEEKLY");
    expect(trash.memberName).toBe("Zayn");
    expect(describeQuickAdd(trash)).toContain("Task · Trash");
    expect(describeQuickAdd(trash)).toContain("Zayn");
  });

  it("recognizes a bill, a list item, and a note", () => {
    expect(parseQuickAdd("Electric bill $42", { now, timeZone: ZONE, members }).kind).toBe("bill");
    expect(parseQuickAdd("Electric bill $42", { now, timeZone: ZONE, members }).amountCents).toBe(4200);
    expect(parseQuickAdd("buy oat milk", { now, timeZone: ZONE, members }).kind).toBe("list_item");
    expect(parseQuickAdd("remember the permission slip", { now, timeZone: ZONE, members, forcedKind: "note" }).kind).toBe("note");
    expect(parseQuickAdd("Pack the car", { now, timeZone: ZONE, members, forcedKind: "task" }).kind).toBe("task");
  });

  it("reads a deposit and a payment, and leaves a bill as a bill", () => {
    const deposit = parseQuickAdd("deposit 200", { now, timeZone: ZONE, members });
    expect(deposit.kind).toBe("deposit");
    expect(deposit.amountCents).toBe(20000);
    expect(describeQuickAdd(deposit)).toContain("Deposit");
    expect(describeQuickAdd(deposit)).toContain("$200");
    const paycheck = parseQuickAdd("$500 paycheck", { now, timeZone: ZONE, members });
    expect(paycheck.kind).toBe("deposit");
    expect(paycheck.amountCents).toBe(50000);
    const gas = parseQuickAdd("$45 gas", { now, timeZone: ZONE, members });
    expect(gas.kind).toBe("payment");
    expect(gas.title).toBe("Gas");
    expect(gas.amountCents).toBe(4500);
    expect(describeQuickAdd(gas)).toContain("Payment");
    expect(describeQuickAdd(gas)).toContain("Gas");
    const water = parseQuickAdd("Water bill $62 Fri", { now, timeZone: ZONE, members });
    expect(water.kind).toBe("bill");
    expect(water.amountCents).toBe(6200);
    expect(water.title).toBe("Water");
  });
});

describe("checkbook", () => {
  it("adds a deposit and a payment to the opening balance", () => {
    const result = registerBalances({
      openingCents: 100000,
      asOf: "2026-12-13",
      nextPayDate: "2026-12-18",
      unpaidBeforePaydayCents: 0,
      entries: [
        { id: "deposit", date: "2026-12-13", amountCents: 50000, cleared: true },
        { id: "payment", date: "2026-12-13", amountCents: -20000, cleared: true },
      ],
    });
    expect(result.currentCents).toBe(130000);
    expect(result.runningById.get("deposit")).toBe(150000);
    expect(result.runningById.get("payment")).toBe(130000);
    const ordered = registerBalances({
      openingCents: 100000,
      asOf: "2026-12-13",
      nextPayDate: "2026-12-18",
      unpaidBeforePaydayCents: 0,
      entries: [
        { id: "later", date: "2026-12-13", amountCents: -20000, cleared: true, order: "2026-12-13T18:00:00Z" },
        { id: "earlier", date: "2026-12-13", amountCents: 50000, cleared: true, order: "2026-12-13T12:00:00Z" },
      ],
    });
    expect(ordered.runningById.get("earlier")).toBe(150000);
    expect(ordered.runningById.get("later")).toBe(130000);
    expect(ordered.currentCents).toBe(130000);
  });

  it("keeps a future entry out of the current balance and in the projection", () => {
    const result = registerBalances({
      openingCents: 100000,
      asOf: "2026-12-13",
      nextPayDate: "2026-12-18",
      unpaidBeforePaydayCents: 0,
      entries: [{ id: "later", date: "2026-12-16", amountCents: -1500, cleared: false }],
    });
    expect(result.currentCents).toBe(100000);
    expect(result.projectedCents).toBe(98500);
  });

  it("counts only cleared entries in the cleared balance", () => {
    const result = registerBalances({
      openingCents: 100000,
      asOf: "2026-12-13",
      nextPayDate: "2026-12-18",
      unpaidBeforePaydayCents: 0,
      entries: [
        { id: "in", date: "2026-12-13", amountCents: 50000, cleared: true },
        { id: "out", date: "2026-12-13", amountCents: -20000, cleared: false },
      ],
    });
    expect(result.currentCents).toBe(130000);
    expect(result.clearedCents).toBe(150000);
  });
});

describe("checkbook labels and forecast", () => {
  it("labels a month as money in and money out", () => {
    expect(monthMovement([50000, -20000, -14600, -2000])).toEqual({ inCents: 50000, outCents: 36600 });
  });

  it("puts the low point before payday and adds the paycheck on payday", () => {
    const forecast = buildForecast({
      asOf: "2026-12-13",
      currentCents: 100000,
      horizon: "2027-01-24",
      monthEnd: monthEnd("2026-12-13"),
      paychecks: [{ id: "pay", date: "2026-12-16", amountCents: 200000, status: "expected", name: "Work" }],
      bills: [{ id: "water", date: "2026-12-14", amountCents: 6200, status: "unpaid", name: "Water" }],
      deposits: [],
    });
    expect(forecast.lowestCents).toBe(93800);
    expect(forecast.onPaydayCents).toBe(293800);
    expect(forecast.warning).toBe(false);
  });

  it("drops a skipped paycheck from the forecast", () => {
    const kept = upcomingPaychecks(
      [{ id: "src", name: "Work", amountCents: 200000, rrule: "FREQ=WEEKLY;INTERVAL=2", dtstart: "2026-12-16", who: "Alex" }],
      [{ id: "pay", incomeSourceId: "src", date: "2026-12-16", amountCents: 200000, status: "missed" }],
      "2026-12-13",
      "2026-12-20",
    );
    expect(kept).toEqual([]);
    const forecast = buildForecast({
      asOf: "2026-12-13",
      currentCents: 100000,
      horizon: "2027-01-24",
      monthEnd: "2026-12-31",
      paychecks: [{ id: "pay", date: "2026-12-16", amountCents: 200000, status: "missed", name: "Work" }],
      bills: [{ id: "water", date: "2026-12-14", amountCents: 6200, status: "unpaid", name: "Water" }],
      deposits: [],
    });
    expect(forecast.onPaydayCents).toBeNull();
    expect(forecast.timeline.some((row) => row.kind === "paycheck")).toBe(false);
    expect(forecast.lowestCents).toBe(93800);
  });

  it("shows a one-off future deposit on the timeline and not in today's balance", () => {
    const forecast = buildForecast({
      asOf: "2026-12-13",
      currentCents: 100000,
      horizon: "2027-01-24",
      monthEnd: "2026-12-31",
      paychecks: [],
      bills: [],
      deposits: [{ id: "bonus", date: "2026-12-20", amountCents: 50000, name: "Bonus" }],
    });
    expect(forecast.currentCents).toBe(100000);
    expect(forecast.timeline.map((row) => row.name)).toContain("Bonus");
    expect(forecast.timeline.find((row) => row.name === "Bonus")?.balanceCents).toBe(150000);
  });

  it("warns when a projection goes below zero", () => {
    const forecast = buildForecast({
      asOf: "2026-12-13",
      currentCents: 1000,
      horizon: "2027-01-24",
      monthEnd: "2026-12-31",
      paychecks: [{ id: "pay", date: "2026-12-20", amountCents: 500, status: "expected", name: "Work" }],
      bills: [{ id: "rent", date: "2026-12-14", amountCents: 5000, status: "unpaid", name: "Rent" }],
      deposits: [],
    });
    expect(forecast.lowestCents).toBeLessThan(0);
    expect(forecast.warning).toBe(true);
  });
});

describe("home card prefs", () => {
  it("drops hidden cards saved by the previous home", () => {
    expect(parseHomeCards([{ id: "bills_before_payday", hidden: true }, { id: "recent_updates", hidden: true }])).toEqual([]);
    expect(parseHomeCards({ v: 2, cards: [{ id: "dinner", hidden: true }] })).toEqual([{ id: "dinner", hidden: true }]);
  });
});

describe("chore rotation", () => {
  it("moves to the next kid each week and wraps", () => {
    const kids = ["zayn", "judah", "maizy"];
    expect(rotationAssignee(kids, "2026-12-14", "2026-12-14")).toBe("zayn");
    expect(rotationAssignee(kids, "2026-12-14", "2026-12-21")).toBe("judah");
    expect(rotationAssignee(kids, "2026-12-14", "2026-12-28")).toBe("maizy");
    expect(rotationAssignee(kids, "2026-12-14", "2027-01-04")).toBe("zayn");
  });
});

describe("home ranking", () => {
  it("puts an overdue bill and a soon event above lower cards", () => {
    const cards = rankHomeCards({
      hoursUntilNextEvent: 1.5,
      overdueCount: 1,
      billsBeforePayday: 2,
      hasCashflow: true,
      hasDinner: true,
      hasChurchOrKids: true,
      uncheckedItems: 3,
      hasGoal: true,
      hasActivity: true,
      prefs: [],
    });
    expect(cards.map((card) => card.id).slice(0, 2)).toEqual(["overdue", "next_up"]);
    expect(cards.findIndex((card) => card.id === "dinner")).toBeGreaterThan(2);
  });

  it("hides a card and keeps the remaining order", () => {
    const prefs = hideCard([], "dinner", ["overdue", "next_up", "dinner", "on_the_list"]);
    const cards = rankHomeCards({
      hoursUntilNextEvent: 1,
      overdueCount: 1,
      billsBeforePayday: 0,
      hasCashflow: false,
      hasDinner: true,
      hasChurchOrKids: false,
      uncheckedItems: 1,
      hasGoal: false,
      hasActivity: false,
      prefs,
    });
    expect(cards.map((card) => card.id)).not.toContain("dinner");
  });
});

describe("reminders", () => {
  it("sends nothing during quiet hours and still builds a morning digest", () => {
    const evening = new Date("2026-12-14T04:00:00Z");
    expect(inQuietHours(evening, "21:30", "06:30", ZONE)).toBe(true);
    expect(
      planReminder({
        id: "r1",
        remindAt: "2026-12-14T03:00:00Z",
        lastSentAt: null,
        snoozedUntil: null,
        now: evening,
        quietStart: "21:30",
        quietEnd: "06:30",
        timeZone: ZONE,
      }).reason,
    ).toBe("quiet_hours");

    const morning = new Date("2026-12-13T12:50:00Z");
    expect(inQuietHours(morning, "21:30", "06:30", ZONE)).toBe(false);
    expect(digestIsDue(morning, "06:45", ZONE, null)).toBe(true);
    expect(digestIsDue(morning, "06:45", ZONE, "2026-12-13")).toBe(false);
    expect(buildDigest({ dateLabel: "Sunday", events: ["Practice"], tasks: ["Trash"], bills: [] })).toContain("Practice");
  });
});

describe("export zip and ics", () => {
  it("stores json, csv, and ics names in the archive", () => {
    const ics = eventsToIcs([
      {
        id: "1",
        title: "Practice",
        notes: null,
        location: null,
        allDay: false,
        startsAt: "2026-12-15T23:30:00.000Z",
        endsAt: "2026-12-16T00:30:00.000Z",
        startDate: null,
        endDate: null,
        timeZone: ZONE,
        rrule: "FREQ=WEEKLY;BYDAY=TU",
      },
    ]);
    const bytes = zipStore([
      { name: "household.json", data: '{"household":"synthetic"}' },
      { name: "bills.csv", data: "name,amount_cents\nElectric,14600\n" },
      { name: "calendar.ics", data: ics },
    ]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("household.json");
    expect(text).toContain("bills.csv");
    expect(text).toContain("calendar.ics");
    expect(text).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU");
  });
});

describe("friendly dates", () => {
  it("says today, tomorrow, or a weekday, and never an ISO date", () => {
    expect(friendlyDate("2026-12-15", "2026-12-15")).toBe("Today");
    expect(friendlyDate("2026-12-16", "2026-12-15")).toBe("Tomorrow");
    expect(weekdayDate("2026-12-15")).toBe("Tue, Dec 15");
    expect(friendlyPayday("2026-12-18")).toBe("Payday Fri, Dec 18");
    expect(friendlyPayday(null)).toBe("Payday not set");
    expect(weekdayDate("2026-12-15")).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});

describe("logs", () => {
  it("drops personal fields", () => {
    const line = logEvent("write_failed", { entity: "list_item", email: "seth@example.test", householdId: "abc" });
    expect(line).not.toContain("@");
    expect(line).not.toContain("email");
    expect(line).toContain("list_item");
  });
});
