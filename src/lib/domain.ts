import "server-only";
import { createClient } from "@/lib/supabase/server";
import { cashflow, type CashflowResult } from "@/lib/cashflow";
import { expandEvent, type EventSeries, type Occurrence } from "@/lib/recurrence";
import { rankHomeCards, type CardId, type RankedCard } from "@/lib/ranking";
import type { AppContext, MemberRow } from "@/lib/session";
import { localDate } from "@/lib/time";

export type Domain = {
  limits: {id:string; name:string; planned:number; used:number}[];
  budgetError:boolean;
  categoryNames:string[];
  today: string;
  occurrences: Occurrence[];
  tasks: TaskRow[];
  assignees: { task_id: string; member_id: string }[];
  lists: ListRow[];
  items: ItemRow[];
  catalog: CatalogRow[];
  accounts: { id: string; name: string; balance_cents: number; is_cashflow: boolean; kind: string }[];
  bills: { id: string; name: string; amount_cents: number; is_variable: boolean; next_due_date: string }[];
  payments: { id: string; bill_id: string; due_date: string; amount_cents: number; status: string; name: string }[];
  goals: { id: string; title: string; target_cents: number | null; current_cents: number | null }[];
  activity: { id: number; summary: string; created_at: string }[];
  inbox: { id: string; body: string; created_at: string; processed_at: string | null }[];
  cash: CashflowResult;
  paychecks: { id: string; name: string; expected_date: string; expected_cents: number; status: string }[];
  cards: RankedCard[];
  membersById: Map<string, MemberRow>;
  nextUp: Occurrence | null;
};

type TaskRow = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  rrule: string | null;
  recurrence_mode: "fixed_schedule" | "after_completion";
  is_chore: boolean;
  priority: number;
  completed_at: string | null;
  parent_task_id: string | null;
  category: string;
  visibility: string;
};

type ListRow = { id: string; name: string; store_name: string | null; kind: string };
type ItemRow = {
  id: string;
  list_id: string;
  name: string;
  quantity: number | null;
  aisle: string | null;
  added_by: string;
  checked_at: string | null;
  checked_by: string | null;
};
type CatalogRow = { id: string; name_key: string; display_name: string; aisle: string | null; purchase_count: number };

export async function loadDomain(ctx: AppContext, focus?: string): Promise<Domain> {
  const supabase = await createClient();
  const id = ctx.household.id;
  const today = localDate(new Date(), ctx.household.time_zone);
  const [
    occurrences,
    tasks,
    assignees,
    lists,
    items,
    catalog,
    accounts,
    bills,
    payments,
    categories,
    budgets,
    transactions,
    goals,
    activity,
    inbox,
  ] = await Promise.all([
    loadEvents(ctx, focus),
    supabase.from("tasks").select("*").eq("household_id", id).is("deleted_at", null).order("due_date"),
    supabase.from("task_assignees").select("task_id, member_id"),
    supabase.from("lists").select("id, name, store_name, kind").eq("household_id", id).is("archived_at", null).order("sort_order"),
    supabase.from("list_items").select("id, list_id, name, quantity, aisle, added_by, checked_at, checked_by").eq("household_id", id).order("created_at"),
    supabase.from("item_catalog").select("id, name_key, display_name, aisle, purchase_count").eq("household_id", id).order("purchase_count", { ascending: false }),
    supabase.from("accounts").select("id, name, balance_cents, is_cashflow, kind").eq("household_id", id),
    supabase.from("bills").select("id, name, amount_cents, is_variable, next_due_date").eq("household_id", id).eq("active", true),
    supabase.from("bill_payments").select("id, bill_id, due_date, amount_cents, status").eq("household_id", id),
    supabase.from("budget_categories").select("id, name, grp").eq("household_id", id),
    supabase.from("budgets").select("category_id, period_start, planned_cents").eq("household_id", id),
    supabase.from("transactions").select("account_id, category_id, occurred_on, amount_cents").eq("household_id", id),
    supabase.from("goals").select("id, title, target_cents, current_cents").eq("household_id", id).is("archived_at", null),
    supabase.from("activity_log").select("id, summary, created_at").eq("household_id", id).order("created_at", { ascending: false }).limit(8),
    supabase.from("inbox_items").select("id, body, created_at, processed_at").eq("household_id", id).order("created_at", { ascending: false }).limit(20),
  ]);

  const billName = new Map((bills.data ?? []).map((bill) => [bill.id as string, bill.name as string]));
  const namedPayments = (payments.data ?? []).map((payment) => ({
    ...payment,
    name: billName.get(payment.bill_id) ?? "Bill",
  }));
  const month = today.slice(0, 7);
  const posted = new Map<string,number>();
  const spent = new Map<string, number>();
  for (const txn of transactions.data ?? []) {
    if (txn.occurred_on > today) continue;
    posted.set(txn.account_id,(posted.get(txn.account_id) ?? 0) + Number(txn.amount_cents));
    if (!String(txn.occurred_on).startsWith(month) || txn.amount_cents >= 0 || !txn.category_id) continue;
    spent.set(txn.category_id, (spent.get(txn.category_id) ?? 0) - txn.amount_cents);
  }
  const groupByCategory = new Map((categories.data ?? []).map((category) => [category.id as string, category.grp as string]));

  const { data: incomeRows } = await supabase.from("income_sources").select("id, name").eq("household_id", id);
  const incomeName = new Map((incomeRows ?? []).map((row) => [row.id as string, row.name as string]));
  const { data: paycheckRows } = await supabase
    .from("paychecks")
    .select("id, income_source_id, expected_date, expected_cents, status")
    .eq("household_id", id)
    .order("expected_date");
  const cashWithPay = cashflow({
    asOf: today,
    accounts: (accounts.data ?? []).map((account) => ({ balanceCents: Number(account.balance_cents) + (posted.get(account.id) ?? 0), isCashflow: account.is_cashflow })),
    paychecks: (paycheckRows ?? []).map((paycheck) => ({
      expectedDate: paycheck.expected_date,
      expectedCents: Number(paycheck.expected_cents),
      status: paycheck.status,
    })),
    billPayments: namedPayments.map((payment) => ({
      dueDate: payment.due_date,
      amountCents: Number(payment.amount_cents),
      status: payment.status,
      name: payment.name,
    })),
    budgets: (budgets.data ?? [])
      .filter((budget) => String(budget.period_start).startsWith(month))
      .map((budget) => ({
        plannedCents: Number(budget.planned_cents),
        spentCents: spent.get(budget.category_id) ?? 0,
        group: groupByCategory.get(budget.category_id) ?? "essential",
      })),
  });

  const upcoming = occurrences
    .filter((occurrence) => occurrence.startsAt && new Date(occurrence.startsAt).getTime() >= Date.now())
    .sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  const next = upcoming[0];
  const hoursUntilNextEvent = next?.startsAt ? (new Date(next.startsAt).getTime() - Date.now()) / 3_600_000 : null;
  const overdueBills = namedPayments.filter((payment) => payment.status === "unpaid" && payment.due_date < today);
  const overdueChores = (tasks.data ?? []).filter((task) => task.due_date && task.due_date < today && !task.completed_at && !task.parent_task_id);
  const childIds = new Set(ctx.members.filter((member) => member.role === "child").map((member) => member.id));
  const weekEnd = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const hasChurchOrKids = occurrences.some((occurrence) => {
    const when = occurrence.startsAt ?? (occurrence.startDate ? `${occurrence.startDate}T12:00:00Z` : null);
    if (!when || when > weekEnd) return false;
    return occurrence.category === "church" || occurrence.category === "sports" || occurrence.category === "school" || occurrence.memberIds.some((memberId) => childIds.has(memberId));
  });
  const unchecked = (items.data ?? []).filter((item) => !item.checked_at).length;
  const cards = rankHomeCards({
    hoursUntilNextEvent,
    overdueCount: overdueBills.length + overdueChores.length,
    billsBeforePayday: cashWithPay.billsBeforePay.length,
    hasCashflow: cashWithPay.nextPayDate != null,
    hasDinner: Boolean(ctx.household.dinner_note && ctx.household.dinner_on === today),
    hasChurchOrKids,
    uncheckedItems: unchecked,
    hasGoal: (goals.data ?? []).length > 0,
    hasActivity: (activity.data ?? []).length > 0,
    prefs: ctx.prefs.home_cards,
  });

  return {
    today,
    categoryNames:(categories.data ?? []).map(c => c.name as string),
    budgetError:Boolean(categories.error || budgets.error || transactions.error),
    limits:(budgets.data ?? []).filter(b => b.period_start === month+"-01").map(b => ({
      id:b.category_id, name:categories.data?.find(c => c.id === b.category_id)?.name ?? "Unknown",
      planned:Number(b.planned_cents), used:spent.get(b.category_id) ?? 0
    })),
    occurrences,
    tasks: (tasks.data ?? []) as TaskRow[],
    assignees: assignees.data ?? [],
    lists: (lists.data ?? []) as ListRow[],
    items: (items.data ?? []) as ItemRow[],
    catalog: (catalog.data ?? []) as CatalogRow[],
    accounts: accounts.data ?? [],
    bills: bills.data ?? [],
    payments: namedPayments,
    goals: goals.data ?? [],
    activity: activity.data ?? [],
    inbox: inbox.data ?? [],
    cash: cashWithPay,
    paychecks: (paycheckRows ?? []).map((paycheck) => ({
      id: paycheck.id as string,
      name: incomeName.get(paycheck.income_source_id) ?? "Paycheck",
      expected_date: paycheck.expected_date as string,
      expected_cents: Number(paycheck.expected_cents),
      status: paycheck.status as string,
    })),
    cards,
    membersById: new Map(ctx.members.map((member) => [member.id, member])),
    nextUp: next ?? null,
  };
}

function dedupeOccurrences(items: Occurrence[], zone: string): Occurrence[] {
  const seen = new Set<string>();
  const unique: Occurrence[] = [];
  for (const item of items) {
    const day = item.allDay ? item.startDate ?? "" : item.startsAt ? localDate(new Date(item.startsAt), zone) : "";
    const key = `${item.eventId}:${day}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique.sort((a,b) => {
    const key = (e:Occurrence) => e.startsAt ?? (e.startDate + "T00:00:00Z");
    return Date.parse(key(a)) - Date.parse(key(b));
  });
}

export function cardLabel(id: CardId): string {
  const labels: Record<CardId, string> = {
    next_up: "Next up",
    overdue: "Overdue",
    bills_before_payday: "Before payday",
    left_until_payday: "Left until payday",
    dinner: "Dinner",
    church_and_kids: "This week",
    on_the_list: "On the list",
    goals: "Goal",
    recent_updates: "Recent",
  };
  return labels[id];
}

export async function loadEvents(ctx:AppContext,focus?:string) {
  const supabase = await createClient();
  const id = ctx.household.id;
  const [events,overrides] = await Promise.all([
    supabase.from("events").select("*").eq("household_id", id).is("deleted_at", null),
    supabase.from("event_overrides").select("*").eq("household_id", id),
  ]);
  if(events.error || overrides.error) throw new Error("Calendar unavailable");
  const eventRows = events.data ?? [];
  const eventIds = eventRows.map((event) => event.id as string);
  const { data: eventMembers } = eventIds.length
    ? await supabase.from("event_members").select("event_id, member_id").in("event_id", eventIds)
    : { data: [] as { event_id: string; member_id: string }[] };

  const center = focus ? Date.parse(focus + "T12:00:00Z") : Date.now();
  const windowStart = new Date(center - (focus ? 35 : 10) * 86_400_000);
  const windowEnd = new Date(center + 40 * 86_400_000);
  const occurrences = eventRows.flatMap((row) => {
    const series: EventSeries = {
      id: row.id,
      title: row.title,
      notes: row.notes,
      location: row.location,
      category: row.category,
      allDay: row.all_day,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      startDate: row.start_date,
      endDate: row.end_date,
      timeZone: row.time_zone,
      rrule: row.rrule,
      exdates: row.exdates ?? [],
      memberIds: (eventMembers ?? []).filter((member) => member.event_id === row.id).map((member) => member.member_id),
      overrides: (overrides.data ?? [])
        .filter((override) => override.event_id === row.id)
        .map((override) => ({
          originalStart: override.original_start,
          isCancelled: override.is_cancelled,
          title: override.title,
          startsAt: override.starts_at,
          endsAt: override.ends_at,
          location: override.location,
          notes: override.notes,
        })),
    };
    return expandEvent(series, windowStart, windowEnd);
  });

  return dedupeOccurrences(occurrences,ctx.household.time_zone);
}
