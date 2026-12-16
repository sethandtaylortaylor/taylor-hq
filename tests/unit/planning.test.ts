import { expect, it } from "vitest";
import { monthPlan, reallocate } from "@/lib/planning";
import { overlaps, weekDates } from "@/lib/calendar";

it("reserves overages and uncategorized purchases once while excluding future activity", () => {
  const date = "2026-12-16";
  const entry = { id: "1", date, payee: "Store", category: "a" };
  const plan = monthPlan(
    [{ id: "a", name: "Shopping", planned: 10000 }],
    [
      { ...entry, amount: -12000 },
      { ...entry, amount: 24000, category: null },
      { ...entry, amount: -1000, category: null },
      { ...entry, amount: 5000, date: "2026-12-17" },
    ],
    date,
    2000,
  );
  expect(plan).toMatchObject({
    received: 24000,
    spent: 13000,
    over: 2000,
    unplanned: 1000,
    unassigned: 13000,
  });
  expect(plan.outside).toHaveLength(1);
});
it("moves only unspent funds and conserves the total", () => {
  expect(reallocate(12500, 8000, 11000, 1500)).toEqual([11000, 9500]);
  for (const invalid of [-1, 0, 0.1, 1501, Infinity])
    expect(reallocate(12500, 8000, 11000, invalid)).toBeNull();
});
it("marks intersecting times, ignoring adjacent and all-day events", () => {
  const slot = (h: number) => ({
    startsAt: "2026-12-16T" + h + ":00:00Z",
    endsAt: "2026-12-16T" + (h + 1) + ":00:00Z",
  });
  expect(overlaps([slot(10), slot(11), slot(11), { ...slot(10), allDay: true }])).toEqual(new Set([1, 2]));
});
it("keeps a single Sunday to Saturday week across years", () => {
  const week = weekDates("2027-01-01");
  expect([week[0], week[6]]).toEqual(["2026-12-27", "2027-01-02"]);
});
