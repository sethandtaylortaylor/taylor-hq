"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireContext } from "@/lib/session";
import { createClient as createServer } from "@/lib/supabase/server";
import { saveEntry } from "@/app/money/actions";
import { billRrule, expandPayDates, nextWeekday, scheduleRrule, type PaySchedule } from "@/lib/schedule";
import { localDate } from "@/lib/time";

const COLORS = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"] as const;
const STEPS = ["family", "pay", "bills", "rhythm", "chores", "list"] as const;

function nextStep(current: string): string {
  const index = STEPS.indexOf(current as (typeof STEPS)[number]);
  const following = STEPS[index + 1];
  return following ? `/setup?step=${following}` : "/";
}

export async function saveSetupFamily(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const ids = formData.getAll("existing_id").map(String);
  const names = formData.getAll("existing_name").map(String);
  const colors = formData.getAll("existing_color").map(String);
  for (const [index, id] of ids.entries()) {
    const name = names[index]?.trim();
    const color = colors[index];
    if (!name || !COLORS.includes(color as (typeof COLORS)[number])) continue;
    await supabase.from("members").update({ display_name: name.slice(0, 40), color_key: color }).eq("id", id).eq("household_id", ctx.household.id);
  }
  const newNames = formData.getAll("new_name").map(String);
  const newRoles = formData.getAll("new_role").map(String);
  const newColors = formData.getAll("new_color").map(String);
  let sort = ctx.members.length;
  for (const [index, raw] of newNames.entries()) {
    const name = raw.trim();
    if (!name) continue;
    const role = newRoles[index] === "adult" ? "adult" : "child";
    const color = COLORS.includes(newColors[index] as (typeof COLORS)[number]) ? newColors[index] : "seth";
    await supabase.from("members").insert({
      household_id: ctx.household.id,
      role,
      display_name: name.slice(0, 40),
      color_key: color,
      user_id: null,
      sort_order: sort,
    });
    sort += 1;
  }
  revalidatePath("/");
  redirect(nextStep("family"));
}

export async function saveSetupPay(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const openingRaw = String(formData.get("opening") ?? "").trim();
  const openingOn = String(formData.get("opening_on") ?? "");
  if (openingRaw && /^\d{4}-\d{2}-\d{2}$/.test(openingOn)) {
    const opening = Math.round(Number(openingRaw) * 100);
    if (Number.isFinite(opening) && opening >= 0) {
      const { data: existing } = await supabase.from("accounts").select("id").eq("household_id", ctx.household.id).eq("kind", "checking").limit(1).maybeSingle();
      const row = { balance_cents: opening, balance_as_of: `${openingOn}T12:00:00Z`, name: "Checking", is_cashflow: true };
      const { error } = existing
        ? await supabase.from("accounts").update(row).eq("id", existing.id)
        : await supabase.from("accounts").insert({ ...row, household_id: ctx.household.id, kind: "checking", visibility: "household", owner_member_id: ctx.member.id });
      if (error) redirect("/setup?step=pay&error=Couldn't%20save%20the%20starting%20balance");
    }
  }
  for (const slot of new Set(formData.getAll("pay_slot").map(String))) {
    const name = String(formData.get(`name_${slot}`) ?? "").trim();
    const dollars = String(formData.get(`amount_${slot}`) ?? "").trim();
    const schedule = String(formData.get(`schedule_${slot}`) ?? "") as PaySchedule;
    const start = String(formData.get(`next_${slot}`) ?? "");
    if (!name || !dollars || !/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
    if (!["once","weekly", "biweekly", "twice", "monthly"].includes(schedule)) continue;
    const amount = Math.round(Number(dollars) * 100);
    if (!Number.isFinite(amount) || amount < 0) continue;
    const earner = String(formData.get(`earner_${slot}`) ?? "") || null;
    if(schedule==="once" && start<=localDate(new Date(),ctx.household.time_zone)) {
      const entry = new FormData();
      entry.set("direction","deposit");
      entry.set("payee",name);
      entry.set("date",start);
      entry.set("amount",dollars);
      entry.set("person",earner ?? "");
      await saveEntry(entry);
      continue;
    }
    const { data: source, error } = await supabase
      .from("income_sources")
      .insert({
        household_id: ctx.household.id,
        earner_member_id: earner,
        name: name.slice(0, 80),
        amount_cents: amount,
        rrule: scheduleRrule(schedule),
        dtstart: start,
      })
      .select("id")
      .single();
    if (error || !source) redirect("/setup?step=pay&error=Couldn't%20save%20the%20paycheck");
    const dates = expandPayDates(start, schedule, 6);
    const { error: payError } = await supabase.from("paychecks").insert(
      dates.map((expected_date) => ({
        household_id: ctx.household.id,
        income_source_id: source.id,
        expected_date,
        expected_cents: amount,
        status: "expected" as const,
      })),
    );
    if (payError) redirect("/setup?step=pay&error=Couldn't%20save%20the%20paycheck");
  }
  revalidatePath("/money");
  revalidatePath("/");
  if(formData.has("standalone")) redirect("/money?view=paychecks");
  redirect(nextStep("pay"));
}

export async function saveSetupBills(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const names = formData.getAll("bill_name").map(String);
  const amounts = formData.getAll("bill_amount").map(String);
  const dues = formData.getAll("bill_due").map(String);
  const repeats = formData.getAll("bill_repeat").map(String);
  const autopays = new Set(formData.getAll("bill_autopay").map(String));
  const newBills = [];
  for (const [index, raw] of names.entries()) {
    const name = raw.trim();
    const due = dues[index] ?? "";
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(due)) continue;
    const amount = Math.round(Number(amounts[index] || "0") * 100);
    const repeat = billRrule(repeats[index] || "monthly");
    newBills.push({
        household_id: ctx.household.id,
        name: name.slice(0, 80),
        amount_cents: amount,
        rrule: repeat,
        next_due_date: due,
        autopay: autopays.has(String(index)),
        is_subscription: /sub/i.test(name),
        visibility: "household",
        owner_member_id: ctx.member.id,
    });
  }
  if(newBills.length){
    const {data:created,error} = await supabase.from("bills").insert(newBills).select("id,next_due_date,amount_cents");
    if(error || !created?.length) redirect("/setup?step=bills&error=Could%20not%20save%20bills");
    const {error:paymentError}=await supabase.from("bill_payments").insert(created.map(bill=>({
      household_id:ctx.household.id,bill_id:bill.id,due_date:bill.next_due_date,
      amount_cents:bill.amount_cents,status:"unpaid",
    })));
    if(paymentError) redirect("/setup?step=bills&error=Bills%20saved%20but%20payments%20failed.%20Do%20not%20resubmit.");
  }
  revalidatePath("/money");
  redirect(nextStep("bills"));
}

export async function saveSetupRhythm(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const today = localDate(new Date(), ctx.household.time_zone);
  const titles = formData.getAll("event_title").map(String);
  const days = formData.getAll("event_day").map(String);
  const times = formData.getAll("event_time").map(String);
  const people = formData.getAll("event_person").map(String);
  const { fromZonedTime } = await import("date-fns-tz");
  for (const [index, raw] of titles.entries()) {
    const title = raw.trim();
    if (!title) continue;
    const weekday = Number(days[index] ?? "0");
    const date = nextWeekday(today, Number.isFinite(weekday) ? weekday : 0);
    const time = times[index] || "09:00";
    const [hour, minute] = time.split(":").map(Number);
    const starts = fromZonedTime(`${date}T${String(hour ?? 9).padStart(2, "0")}:${String(minute ?? 0).padStart(2, "0")}:00`, ctx.household.time_zone);
    const ends = new Date(starts.getTime() + 60 * 60 * 1000);
    const byday = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][weekday] ?? "SU";
    const { data: event, error } = await supabase
      .from("events")
      .insert({
        household_id: ctx.household.id,
        title: title.slice(0, 140),
        all_day: false,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        time_zone: ctx.household.time_zone,
        rrule: `FREQ=WEEKLY;BYDAY=${byday}`,
        category: "family",
        visibility: "household",
        owner_member_id: ctx.member.id,
      })
      .select("id")
      .single();
    if (error || !event) redirect("/setup?step=rhythm&error=Couldn't%20save%20an%20event");
    if (people[index]) {
      const {error:assignError}=await supabase.from("event_members").insert({event_id:event.id,member_id:people[index]});
      if(assignError)redirect("/setup?step=rhythm&error=Event%20saved%20but%20assignment%20failed");
    }
  }
  revalidatePath("/today");
  redirect(nextStep("rhythm"));
}

export async function saveSetupChores(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const dates = formData.getAll("chore_due").map(String);
  for (const [index, raw] of formData.getAll("chore_title").entries()) {
    const title = String(raw).trim();
    if (!title) continue;
    const kids = formData.getAll("chore_kid_"+index).map(String).filter(id=>ctx.members.some(m=>m.id===id));
    const today = localDate(new Date(), ctx.household.time_zone);
    const { data: task, error } = await supabase
      .from("tasks")
      .insert({
        household_id: ctx.household.id,
        title: title.slice(0, 200),
        is_chore: true,
        due_date: dates[index] || today,
        rrule: "FREQ=WEEKLY",
        recurrence_mode: "fixed_schedule",
        category: "cleaning",
        visibility: "household",
        owner_member_id: ctx.member.id,
      })
      .select("id")
      .single();
    if (error || !task) redirect("/setup?step=chores&error=Couldn't%20save%20the%20chore");
    if(kids.length) {
      const {error:assignError}=await supabase.from("task_assignees").insert(kids.map(member_id=>({task_id:task.id,member_id})));
      if(assignError)redirect("/today?error=Chore%20saved%20but%20assignment%20failed");
    }
  }
  revalidatePath("/today");
  revalidatePath("/");
  if(formData.has("quick")) redirect("/today?date="+dates[0]);
  redirect(nextStep("chores"));
}

export async function saveSetupList(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const name = String(formData.get("list_name") ?? "").trim() || "Groceries";
  await supabase.from("lists").insert({
    household_id: ctx.household.id,
    name: name.slice(0, 80),
    kind: "shopping",
    visibility: "household",
    owner_member_id: ctx.member.id,
  });
  await supabase.from("households").update({ setup_completed_at: new Date().toISOString() }).eq("id", ctx.household.id);
  revalidatePath("/family");
  redirect("/");
}

export async function skipSetup() {
  const ctx = await requireContext();
  const supabase = await createServer();
  await supabase.from("households").update({ setup_completed_at: new Date().toISOString() }).eq("id", ctx.household.id);
  revalidatePath("/");
  redirect("/");
}

export async function saveBillDetails(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("bill_id"));
  const name = z.string().trim().min(1).max(80).parse(formData.get("name"));
  const amount = Math.round(Number(formData.get("amount")) * 100);
  const due = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("due"));
  await supabase.from("bills").update({ name, amount_cents: amount, next_due_date: due, autopay: formData.get("autopay") === "on" }).eq("id", id).eq("household_id", ctx.household.id);
  await supabase.from("bill_payments").update({ amount_cents: amount, due_date: due }).eq("bill_id", id).eq("household_id", ctx.household.id).eq("status", "unpaid");
  revalidatePath("/money");
  revalidatePath("/");
}

export async function deleteBill(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("bill_id"));
  const { data: bill } = await supabase.from("bills").select("id, household_id, name, amount_cents, rrule, next_due_date, autopay, notes, is_subscription, visibility, owner_member_id, active").eq("id", id).eq("household_id", ctx.household.id).maybeSingle();
  const { data: payments } = await supabase.from("bill_payments").select("id, bill_id, household_id, due_date, amount_cents, status").eq("bill_id", id).eq("household_id", ctx.household.id);
  const { rememberUndo } = await import("@/lib/undo");
  if (bill) await rememberUndo({ kind: "bill", name: bill.name, householdId: ctx.household.id, bill, payments: payments ?? [] });
  await supabase.from("bill_payments").delete().eq("bill_id", id).eq("household_id", ctx.household.id);
  await supabase.from("bills").delete().eq("id", id).eq("household_id", ctx.household.id);
  revalidatePath("/money");
  revalidatePath("/");
}

export async function savePaycheckDetails(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("paycheck_id"));
  const amount = Math.round(Number(formData.get("amount")) * 100);
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("date"));
  await supabase.from("paychecks").update({ expected_cents: amount, expected_date: date }).eq("id", id).eq("household_id", ctx.household.id);
  revalidatePath("/money");
  revalidatePath("/");
}

export async function deletePaycheck(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const sourceField = String(formData.get("income_source_id") ?? "");
  let sourceId = z.string().uuid().safeParse(sourceField).success ? sourceField : "";
  if (!sourceId) {
    const id = z.string().uuid().parse(formData.get("paycheck_id"));
    const { data } = await supabase.from("paychecks").select("income_source_id").eq("id", id).eq("household_id", ctx.household.id).maybeSingle();
    sourceId = data?.income_source_id ?? "";
  }
  if (sourceId) {
    await supabase.from("paychecks").delete().eq("income_source_id", sourceId).eq("household_id", ctx.household.id);
    await supabase.from("income_sources").delete().eq("id", sourceId).eq("household_id", ctx.household.id);
  }
  revalidatePath("/money");
  revalidatePath("/");
}

export async function saveChoreDetails(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("task_id"));
  const title = z.string().trim().min(1).max(200).parse(formData.get("title"));
  const due = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("due"));
  const notes = String(formData.get("notes") ?? "").slice(0, 500);
  await supabase.from("tasks").update({ title, due_date: due, notes: notes || null }).eq("id", id).eq("household_id", ctx.household.id);
  revalidatePath("/today");
}

export async function deleteChore(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("task_id"));
  await supabase.from("tasks").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("household_id", ctx.household.id);
  revalidatePath("/today");
}

export async function saveMemberDetails(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("member_id"));
  const name = z.string().trim().min(1).max(40).parse(formData.get("name"));
  const color = z.enum(COLORS).parse(formData.get("color"));
  const birthdate = String(formData.get("birthdate") ?? "");
  await supabase
    .from("members")
    .update({ display_name: name, color_key: color, birthdate: /^\d{4}-\d{2}-\d{2}$/.test(birthdate) ? birthdate : null })
    .eq("id", id)
    .eq("household_id", ctx.household.id);
  revalidatePath("/family");
  revalidatePath("/family/profiles");
}

export async function retireMember(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const id = z.string().uuid().parse(formData.get("member_id"));
  if (id === ctx.member.id) redirect("/family?error=You%20can't%20remove%20yourself");
  await supabase.from("members").update({ is_active: false }).eq("id", id).eq("household_id", ctx.household.id);
  revalidatePath("/family");
}
