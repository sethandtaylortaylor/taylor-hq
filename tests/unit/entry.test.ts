import { describe, it, expect } from "vitest";
import { merchantKey, recentMerchants } from "@/lib/merchants";
import { scheduleRrule, expandPayDates } from "@/lib/schedule";
import { upcomingPaychecks } from "@/lib/forecast";

describe("manual entry", () => {
  it("uses the newest categorized purchase across case and spacing differences", () => {
    expect(merchantKey("  Target  Store ")).toBe("target store");
    expect(
      recentMerchants([
        { name: "Target", category: "" },
        { name: "Target", category: "Shopping" },
        { name: "target ", category: "Food" },
      ]),
    ).toEqual([{ name: "Target", category: "Shopping" }]);
  });
  it("does not generate more checks for one-time income", () => {
    const date = "2026-12-18";
    expect(expandPayDates(date, "once", 10)).toEqual([date]);
    const source = {
      id: "x",
      name: "Assembly",
      who: "Sam",
      amountCents: 10000,
      dtstart: date,
      rrule: scheduleRrule("once"),
    };
    const check = { id: "y", incomeSourceId: "x", date, amountCents: 10000, status: "expected" as const };
    expect(upcomingPaychecks([source], [check], date, "2027-12-31")).toHaveLength(1);
    expect(upcomingPaychecks([source], [{ ...check, status: "received" }], date, "2027-12-31")).toHaveLength(
      0,
    );
  });
});
