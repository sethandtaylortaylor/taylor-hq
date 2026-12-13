import { describe, expect, it } from "vitest";
import { cashflow } from "@/lib/cashflow";
import { formatCents, friendlyDate, friendlyPayday, weekdayDate } from "@/lib/format";
import { eventsToIcs } from "@/lib/ics";
import { logEvent } from "@/lib/logger";
import { parseQuickAdd } from "@/lib/parser";
import { hideCard, rankHomeCards } from "@/lib/ranking";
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

describe("quick add parser", () => {
  const members = [
    { id: "judah", displayName: "Judah" },
    { id: "taylor", displayName: "Taylor" },
  ];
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

  it("recognizes a bill, a list item, and a note", () => {
    expect(parseQuickAdd("Electric bill $42", { now, timeZone: ZONE, members }).kind).toBe("bill");
    expect(parseQuickAdd("Electric bill $42", { now, timeZone: ZONE, members }).amountCents).toBe(4200);
    expect(parseQuickAdd("buy oat milk", { now, timeZone: ZONE, members }).kind).toBe("list_item");
    expect(parseQuickAdd("remember the permission slip", { now, timeZone: ZONE, members, forcedKind: "note" }).kind).toBe("note");
    expect(parseQuickAdd("Pack the car", { now, timeZone: ZONE, members, forcedKind: "task" }).kind).toBe("task");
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
