"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dollarsToCents, ensureChecking } from "@/lib/checking";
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
  const row = {
    occurred_on: date.data,
    amount_cents: direction === "deposit" ? cents : -cents,
    payee: payee.data,
    note: String(formData.get("note") ?? "").slice(0, 500) || null,
    category_id: await categoryId(ctx.household.id, categoryName),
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

export async function receivePaycheck(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("paycheck_id"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const today = localDate(new Date(), ctx.household.time_zone);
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
