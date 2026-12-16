import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { shiftDate, validDay } from "@/lib/calendar";
import { addDaysYmd } from "@/lib/schedule";
import { monthEnd, upcomingPaychecks, type PaySource, type StoredPaycheck } from "@/lib/forecast";
import { monthPlan } from "@/lib/planning";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/session";
import { Plan } from "./plan";

export async function MonthlyBudget({
  ctx,
  today,
  month,
  sources,
  stored,
}: {
  ctx: AppContext;
  today: string;
  month?: string;
  sources: PaySource[];
  stored: StoredPaycheck[];
}) {
  const start = month && validDay(month + "-01") ? month + "-01" : today.slice(0, 7) + "-01";
  const end = monthEnd(start);
  const db = await createClient();
  const id = ctx.household.id;
  const [limits, expenses, categories, previous] = await Promise.all([
    db.from("budgets").select("category_id,planned_cents").eq("household_id", id).eq("period_start", start),
    db
      .from("transactions")
      .select("id,category_id,payee,amount_cents,occurred_on", { count: "exact" })
      .eq("household_id", id)
      .gte("occurred_on", start)
      .lte("occurred_on", end)
      .order("occurred_on", { ascending: false }),
    db.from("budget_categories").select("id,name").eq("household_id", id).order("name"),
    db
      .from("budgets")
      .select("category_id")
      .eq("household_id", id)
      .eq("period_start", shiftDate(start, "month", -1)),
  ]);
  if (limits.error || expenses.error || categories.error || (expenses.count ?? 0) > expenses.data.length)
    return <p role="alert">This plan is missing data. Refresh before making changes.</p>;
  const first = start > today ? start : today;
  const expected =
    end < today
      ? 0
      : upcomingPaychecks(sources, stored, addDaysYmd(first, -1), end)
          .filter((p) => p.date >= first)
          .reduce((sum, p) => sum + p.amountCents, 0);
  const rows = limits.data.map((r) => ({
    id: r.category_id,
    name: categories.data.find((c) => c.id === r.category_id)?.name ?? "Other",
    planned: Number(r.planned_cents),
  }));
  const items = expenses.data.map((r) => ({
    id: r.id,
    category: r.category_id,
    date: r.occurred_on,
    payee: r.payee || "Purchase",
    amount: Number(r.amount_cents),
  }));
  const data = monthPlan(rows, items, today, expected);
  const title = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(start + "T12:00Z"),
  );
  const url = (dir: number) => "/money?view=budget&month=" + shiftDate(start, "month", dir).slice(0, 7);
  return (
    <>
      <nav className="month-nav" aria-label="Budget month">
        <Link aria-label="Previous month" href={url(-1)}>
          <ChevronLeft size={19} />
        </Link>
        <Link aria-label="Current month" href="/money?view=budget">
          {title}
        </Link>
        <Link aria-label="Next month" href={url(1)}>
          <ChevronRight size={19} />
        </Link>
      </nav>
      <Plan
        key={start + JSON.stringify(rows)}
        previous={previous.data?.length ?? 0}
        start={start}
        data={data}
        categories={categories.data}
        expenses={items.filter((t) => t.amount < 0 && t.date <= today)}
        editable={ctx.member.role === "adult" && end >= today}
      />
    </>
  );
}
