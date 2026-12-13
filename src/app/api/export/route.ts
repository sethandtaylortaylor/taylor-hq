import { NextResponse } from "next/server";
import { eventsToIcs } from "@/lib/ics";
import { createClient } from "@/lib/supabase/server";
import { zipStore } from "@/lib/zip";

export async function GET() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return NextResponse.json({ error: "sign in" }, { status: 401 });
  const { data: member } = await supabase.from("members").select("id, role, household_id").eq("user_id", userData.user.id).maybeSingle();
  if (!member || member.role !== "adult") return NextResponse.json({ error: "adults only" }, { status: 403 });

  const [household, members, events, tasks, lists, items, bills, payments, transactions, goals, inbox] = await Promise.all([
    supabase.from("households").select("*").eq("id", member.household_id).single(),
    supabase.from("members").select("*").eq("household_id", member.household_id),
    supabase.from("events").select("*").eq("household_id", member.household_id).is("deleted_at", null),
    supabase.from("tasks").select("*").eq("household_id", member.household_id).is("deleted_at", null),
    supabase.from("lists").select("*").eq("household_id", member.household_id),
    supabase.from("list_items").select("*").eq("household_id", member.household_id),
    supabase.from("bills").select("*").eq("household_id", member.household_id),
    supabase.from("bill_payments").select("*").eq("household_id", member.household_id),
    supabase.from("transactions").select("*").eq("household_id", member.household_id),
    supabase.from("goals").select("*").eq("household_id", member.household_id),
    supabase.from("inbox_items").select("*").eq("household_id", member.household_id),
  ]);

  const json = JSON.stringify({ household: household.data, members: members.data, events: events.data, tasks: tasks.data, lists: lists.data, items: items.data, bills: bills.data, payments: payments.data, transactions: transactions.data, goals: goals.data, inbox: inbox.data }, null, 2);
  const billsCsv = ["name,amount_cents,next_due_date", ...(bills.data ?? []).map((bill) => `${csv(bill.name)},${bill.amount_cents},${bill.next_due_date}`)].join("\n");
  const txCsv = ["occurred_on,amount_cents,payee", ...(transactions.data ?? []).map((txn) => `${txn.occurred_on},${txn.amount_cents},${csv(txn.payee ?? "")}`)].join("\n");
  const listCsv = ["list_id,name,checked_at", ...(items.data ?? []).map((item) => `${item.list_id},${csv(item.name)},${item.checked_at ?? ""}`)].join("\n");
  const ics = eventsToIcs((events.data ?? []).map((event) => ({
    id: event.id,
    title: event.title,
    notes: event.notes,
    location: event.location,
    allDay: event.all_day,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    startDate: event.start_date,
    endDate: event.end_date,
    timeZone: event.time_zone,
    rrule: event.rrule,
  })));
  const zip = zipStore([
    { name: "household.json", data: json },
    { name: "bills.csv", data: billsCsv },
    { name: "transactions.csv", data: txCsv },
    { name: "lists.csv", data: listCsv },
    { name: "calendar.ics", data: ics },
  ]);
  return new NextResponse(Buffer.from(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": "attachment; filename=taylor-hq.zip",
    },
  });
}

function csv(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
