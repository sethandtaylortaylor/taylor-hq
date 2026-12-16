"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dollarsToCents, ensureChecking } from "@/lib/checking";
import { billRrule } from "@/lib/schedule";
import { logEvent } from "@/lib/logger";
import { requireContext } from "@/lib/session";
import { createClient as createServer } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

function refresh() {
  revalidatePath("/");
  revalidatePath("/money");
}

export async function saveOpening(formData: FormData) {
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(formData.get("date"));
  if (cents == null || !date.success) redirect("/money?error=Enter%20a%20starting%20balance%20and%20date");
  const ctx = await requireContext();
  const supabase = await createServer();
  const { data: existing } = await supabase
    .from("accounts")
    .select("id")
    .eq("household_id", ctx.household.id)
    .eq("kind", "checking")
    .limit(1)
    .maybeSingle();
  const row = {
    balance_cents: cents,
    balance_as_of: `${date.data}T12:00:00Z`,
    name: "Checking",
    is_cashflow: true,
  };
  const { error } = existing
    ? await supabase.from("accounts").update(row).eq("id", existing.id)
    : await supabase.from("accounts").insert({
        ...row,
        household_id: ctx.household.id,
        kind: "checking",
        visibility: "household",
        owner_member_id: ctx.member.id,
      });
  if (error) redirect("/money?error=Couldn't%20save%20the%20starting%20balance");
  refresh();
}

async function categoryId(householdId: string, name: string) {
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return null;
  const supabase = await createServer();
  const { data } = await supabase.from("budget_categories").select("id").eq("household_id", householdId).eq("name", trimmed).maybeSingle();
  if (data?.id) return data.id as string;
  const { data: created } = await supabase
    .from("budget_categories")
    .insert({ household_id: householdId, name: trimmed, grp: "lifestyle" })
    .select("id")
    .single();
  return (created?.id as string | undefined) ?? null;
}

export async function saveEntry(formData: FormData) {
  const direction = formData.get("direction") === "deposit" ? "deposit" : "payment";
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(formData.get("date"));
  const payee = z.string().trim().min(1).max(80).safeParse(formData.get("payee"));
  if (cents == null || cents <= 0 || !date.success || !payee.success) {
    redirect("/money?error=Add%20an%20amount,%20a%20description,%20and%20a%20date");
  }
  const ctx = await requireContext();
  const supabase = await createServer();
  const accountId = await ensureChecking(supabase, ctx.household.id, ctx.member.id);
  if (!accountId) redirect("/money?error=Couldn't%20open%20checking");
  const person = String(formData.get("person") ?? "");
  const memberId = ctx.members.some((member) => member.id === person) ? person : null;
  const category = String(formData.get("category") ?? "");
  const custom = String(formData.get("custom_category") ?? "");
  const categoryName = category === "custom" ? custom : category;
  const assignedCategory = await categoryId(ctx.household.id,categoryName);
  if(categoryName.trim() && !assignedCategory) redirect("/money?error=Category%20unavailable.%20Payment%20not%20saved");
  const row = {
    occurred_on: date.data,
    amount_cents: direction === "deposit" ? cents : -cents,
    payee: payee.data,
    note: String(formData.get("note") ?? "").slice(0, 500) || null,
    category_id: assignedCategory,
    member_id: memberId,
  };
  const id = String(formData.get("id") ?? "");
  if (id) {
    const { error } = await supabase.from("transactions").update(row).eq("id", id).eq("household_id", ctx.household.id);
    if (error) {
      logEvent("write_failed", { entity: "transaction" });
      redirect("/money?error=Couldn't%20save%20that%20entry");
    }
  } else {
    const { error } = await supabase.from("transactions").insert({
      ...row,
      household_id: ctx.household.id,
      account_id: accountId,
      source: "manual",
      created_by: ctx.member.id,
      cleared: false,
    });
    if (error) {
      logEvent("write_failed", { entity: "transaction" });
      redirect("/money?error=Couldn't%20save%20that%20entry");
    }
  }
  refresh();
}

export async function deleteEntry(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("id"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const { data: entry } = await supabase
    .from("transactions")
    .select("id, bill_payment_id, paycheck_id")
    .eq("id", id)
    .eq("household_id", ctx.household.id)
    .maybeSingle();
  if (!entry) redirect("/money?error=That%20entry%20is%20gone");
  if (entry.bill_payment_id) {
    await supabase
      .from("bill_payments")
      .update({ status: "unpaid", paid_on: null, paid_by: null, transaction_id: null })
      .eq("id", entry.bill_payment_id);
  }
  if (entry.paycheck_id) {
    await supabase.from("paychecks").update({ status: "expected", received_date: null, received_cents: null }).eq("id", entry.paycheck_id);
  }
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) redirect("/money?error=Couldn't%20delete%20that%20entry");
  refresh();
}

export async function toggleCleared(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("id"));
  const cleared = formData.get("cleared") === "1";
  const ctx = await requireContext();
  const supabase = await createServer();
  const { error } = await supabase.from("transactions").update({ cleared }).eq("id", id).eq("household_id", ctx.household.id);
  if (error) redirect("/money?error=Couldn't%20update%20that%20entry");
  refresh();
}

export async function unpayBill(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("payment"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const { data: payment } = await supabase.from("bill_payments").select("id, transaction_id").eq("id", id).eq("household_id", ctx.household.id).maybeSingle();
  if (!payment) redirect("/money?error=That%20bill%20is%20gone");
  if (payment.transaction_id) {
    const { error } = await supabase.from("transactions").delete().eq("id", payment.transaction_id);
    if (error) redirect("/money?error=Couldn't%20remove%20the%20payment");
  }
  const { error } = await supabase
    .from("bill_payments")
    .update({ status: "unpaid", paid_on: null, paid_by: null, transaction_id: null })
    .eq("id", id);
  if (error) redirect("/money?error=Couldn't%20mark%20that%20unpaid");
  refresh();
}

async function materializePaycheck(formData: FormData, status: "expected" | "missed") {
  const ctx = await requireContext();
  const supabase = await createServer();
  const existing = String(formData.get("paycheck_id") ?? "");
  const sourceId = z.string().uuid().parse(formData.get("income_source_id"));
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("date") ?? formData.get("original_date"));
  const cents = dollarsToCents(String(formData.get("amount") ?? "0")) ?? 0;
  if (existing) {
    const { data } = await supabase.from("paychecks").select("id").eq("id", existing).eq("household_id", ctx.household.id).maybeSingle();
    if (data) return { ctx, supabase, id: data.id as string, cents, date, sourceId };
  }
  const { data: created, error } = await supabase
    .from("paychecks")
    .upsert({
      household_id: ctx.household.id,
      income_source_id: sourceId,
      expected_date: date,
      expected_cents: cents,
      status,
    }, { onConflict: "income_source_id,expected_date" })
    .select("id")
    .single();
  if (error || !created) redirect("/money?error=Couldn't%20save%20that%20paycheck");
  return { ctx, supabase, id: created.id as string, cents, date, sourceId };
}

export async function savePayOccurrence(formData: FormData) {
  const scope = formData.get("scope") === "future" ? "future" : "one";
  const original = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("original_date"));
  const nextDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("date"));
  const held = await materializePaycheck(formData, "expected");
  const cents = dollarsToCents(String(formData.get("amount") ?? "")) ?? held.cents;
  if (scope === "future") {
    await held.supabase.from("income_sources").update({ amount_cents: cents, dtstart: nextDate }).eq("id", held.sourceId).eq("household_id", held.ctx.household.id);
    if (nextDate !== original) {
      await held.supabase.from("paychecks").delete().eq("income_source_id", held.sourceId).eq("household_id", held.ctx.household.id).eq("status", "expected");
      await held.supabase.from("paychecks").insert({
        household_id: held.ctx.household.id,
        income_source_id: held.sourceId,
        expected_date: nextDate,
        expected_cents: cents,
        status: "expected",
      });
    } else {
      await held.supabase.from("paychecks").update({ expected_cents: cents }).eq("income_source_id", held.sourceId).eq("household_id", held.ctx.household.id).eq("status", "expected").gte("expected_date", original);
    }
  } else if (nextDate !== original) {
    await held.supabase.from("paychecks").upsert({
      household_id: held.ctx.household.id,
      income_source_id: held.sourceId,
      expected_date: original,
      expected_cents: cents,
      status: "missed",
    }, { onConflict: "income_source_id,expected_date" });
    await held.supabase.from("paychecks").upsert({
      household_id: held.ctx.household.id,
      income_source_id: held.sourceId,
      expected_date: nextDate,
      expected_cents: cents,
      status: "expected",
    }, { onConflict: "income_source_id,expected_date" });
  } else {
    await held.supabase.from("paychecks").update({ expected_cents: cents, expected_date: nextDate, status: "expected" }).eq("id", held.id);
  }
  refresh();
}

export async function skipPaycheck(formData: FormData) {
  const held = await materializePaycheck(formData, "missed");
  await held.supabase.from("paychecks").update({ status: "missed" }).eq("id", held.id).eq("household_id", held.ctx.household.id);
  refresh();
}

export async function saveFuturePaycheck(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const name = z.string().trim().min(1).max(80).parse(formData.get("name") || "Extra");
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("date"));
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  if (cents == null || cents <= 0) redirect("/money?error=Add%20an%20amount%20and%20a%20date");
  const person = String(formData.get("person") ?? "");
  const earner = ctx.members.some((member) => member.id === person) ? person : null;
  if(date<=localDate(new Date(),ctx.household.time_zone)) {
    formData.set("direction","deposit");
    formData.set("payee",name);
    await saveEntry(formData);
    redirect("/money");
  }
  const { data: source, error } = await supabase
    .from("income_sources")
    .insert({
      household_id: ctx.household.id,
      earner_member_id: earner,
      name,
      amount_cents: cents,
      rrule: "FREQ=ONCE",
      dtstart: date,
      active: true,
    })
    .select("id")
    .single();
  if (error || !source) redirect("/money?error=Couldn't%20save%20that%20paycheck");
  const { error: payError } = await supabase.from("paychecks").insert({
    household_id: ctx.household.id,
    income_source_id: source.id,
    expected_date: date,
    expected_cents: cents,
    status: "expected",
  });
  if (payError) redirect("/money?error=Couldn't%20save%20that%20paycheck");
  refresh();
  redirect("/money?view=paychecks");
}

export async function addBill(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const name = z.string().trim().min(1).max(80).parse(formData.get("name"));
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  const due = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(formData.get("due"));
  if (cents == null || cents < 0 || !due.success) redirect("/money?error=Add%20a%20name,%20an%20amount,%20and%20a%20due%20date");
  const notes = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const { data: bill, error } = await supabase
    .from("bills")
    .insert({
      household_id: ctx.household.id,
      name,
      amount_cents: cents,
      rrule: billRrule(String(formData.get("repeat") ?? "monthly")),
      next_due_date: due.data,
      autopay: formData.get("autopay") === "on",
      notes,
      is_subscription: /sub/i.test(name),
      visibility: "household",
      owner_member_id: ctx.member.id,
    })
    .select("id")
    .single();
  if (error || !bill) redirect("/money?error=Couldn't%20save%20that%20bill");
  const { error: payError } = await supabase.from("bill_payments").insert({
    bill_id: bill.id,
    household_id: ctx.household.id,
    due_date: due.data,
    amount_cents: cents,
    status: "unpaid",
  });
  if (payError) redirect("/money?error=Couldn't%20save%20that%20bill");
  refresh();
}

export async function saveBillEdit(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const billId = z.string().uuid().parse(formData.get("bill_id"));
  const paymentId = z.string().uuid().parse(formData.get("payment_id"));
  const name = z.string().trim().min(1).max(80).parse(formData.get("name"));
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  const due = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(formData.get("due"));
  if (cents == null || !due.success) redirect("/money?error=Add%20an%20amount%20and%20a%20due%20date");
  const scope = formData.get("scope") === "future" ? "future" : "one";
  const notes = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const shared = {
    name,
    autopay: formData.get("autopay") === "on",
    notes,
    rrule: billRrule(String(formData.get("repeat") ?? "monthly")),
    is_subscription: /sub/i.test(name),
  };
  if (scope === "future") {
    await supabase.from("bills").update({ ...shared, amount_cents: cents, next_due_date: due.data }).eq("id", billId).eq("household_id", ctx.household.id);
    await supabase.from("bill_payments").update({ amount_cents: cents }).eq("bill_id", billId).eq("household_id", ctx.household.id).eq("status", "unpaid");
    await supabase.from("bill_payments").update({ amount_cents: cents, due_date: due.data }).eq("id", paymentId).eq("household_id", ctx.household.id);
  } else {
    await supabase.from("bills").update(shared).eq("id", billId).eq("household_id", ctx.household.id);
    await supabase.from("bill_payments").update({ amount_cents: cents, due_date: due.data }).eq("id", paymentId).eq("household_id", ctx.household.id);
  }
  refresh();
}

export async function receivePaycheck(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const today = localDate(new Date(), ctx.household.time_zone);
  let id = String(formData.get("paycheck_id") ?? "");
  if (!id) {
    const held = await materializePaycheck(formData, "expected");
    id = held.id;
  } else {
    z.string().uuid().parse(id);
  }
  const { data: paycheck } = await supabase
    .from("paychecks")
    .select("id, expected_cents, status, income_source_id")
    .eq("id", id)
    .eq("household_id", ctx.household.id)
    .maybeSingle();
  if (!paycheck || paycheck.status === "received") redirect("/money?error=That%20paycheck%20is%20already%20received");
  const accountId = await ensureChecking(supabase, ctx.household.id, ctx.member.id);
  if (!accountId) redirect("/money?error=Couldn't%20open%20checking");
  const { data: source } = await supabase.from("income_sources").select("name").eq("id", paycheck.income_source_id).maybeSingle();
  const { data: txn, error: txnError } = await supabase
    .from("transactions")
    .insert({
      household_id: ctx.household.id,
      account_id: accountId,
      occurred_on: today,
      amount_cents: Number(paycheck.expected_cents),
      payee: source?.name ?? "Paycheck",
      paycheck_id: id,
      source: "manual",
      created_by: ctx.member.id,
      cleared: false,
    })
    .select("id")
    .single();
  if (txnError || !txn) redirect("/money?error=Couldn't%20record%20the%20paycheck");
  const { error } = await supabase
    .from("paychecks")
    .update({ status: "received", received_date: today, received_cents: paycheck.expected_cents })
    .eq("id", id);
  if (error) redirect("/money?error=Couldn't%20mark%20that%20received");
  refresh();
}

export async function setMonthlyLimit(form: FormData) {
  const ctx = await requireContext();
  const period = localDate(new Date(), ctx.household.time_zone).slice(0,7) + "-01";
  const cents = dollarsToCents(String(form.get("amount") ?? ""));
  const name = String(form.get("category") ?? "").trim();
  const fail = "/money?view=budget&error=Could%20not%20save%20limit.%20Refresh%20and%20try%20again.";
  if (ctx.member.role !== "adult" || period !== form.get("month") || cents == null ||
      !Number.isSafeInteger(cents) || cents < 0 || !name || name.length > 40) redirect(fail);
  const id = await categoryId(ctx.household.id, name);
  if (!id) redirect(fail);
  const db = await createServer();
  const { error } = await db.from("budgets").upsert({
    household_id:ctx.household.id, category_id:id, period_start:period, planned_cents:cents
  }, {onConflict:"category_id,period_start"});
  if (error) redirect(fail);
  refresh();
  redirect("/money?view=budget");
}
