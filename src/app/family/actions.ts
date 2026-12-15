"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dollarsToCents } from "@/lib/checking";
import { requireContext } from "@/lib/session";
import { createClient as createServer } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

export async function addPrayer(formData: FormData) {
  const body = z.string().trim().min(1).max(280).parse(formData.get("body"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const today = localDate(new Date(), ctx.household.time_zone);
  const { error } = await supabase.from("prayer_requests").insert({
    household_id: ctx.household.id,
    body,
    requested_on: today,
    created_by: ctx.member.id,
  });
  if (error) redirect("/family/prayer?error=Couldn't%20save%20that");
  revalidatePath("/family/prayer");
}

export async function answerPrayer(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("id"));
  const ctx = await requireContext();
  const supabase = await createServer();
  await supabase.from("prayer_requests").update({ answered_at: new Date().toISOString() }).eq("id", id).eq("household_id", ctx.household.id);
  revalidatePath("/family/prayer");
}

export async function saveMeal(formData: FormData) {
  const title = z.string().trim().min(1).max(80).parse(formData.get("title"));
  const ingredients = String(formData.get("ingredients") ?? "").slice(0, 1000);
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("date"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const { error } = await supabase.from("meals").insert({
    household_id: ctx.household.id,
    meal_date: date,
    slot: "dinner",
    title,
    ingredients,
    created_by: ctx.member.id,
  });
  if (error) redirect("/family/meals?error=Couldn't%20save%20that%20meal");
  if (formData.get("to_list") === "on") {
    const names = ingredients.split(/[\n,]/).map((line) => line.trim()).filter(Boolean).slice(0, 20);
    const { data: existing } = await supabase.from("lists").select("id").eq("household_id", ctx.household.id).eq("kind", "shopping").limit(1).maybeSingle();
    let listId = existing?.id as string | undefined;
    if (!listId) {
      const { data: created } = await supabase.from("lists").insert({
        household_id: ctx.household.id,
        name: "Groceries",
        kind: "shopping",
        visibility: "household",
        owner_member_id: ctx.member.id,
      }).select("id").single();
      listId = created?.id as string | undefined;
    }
    if (listId && names.length) {
      await supabase.from("list_items").insert(names.map((name) => ({
        list_id: listId,
        household_id: ctx.household.id,
        name,
        added_by: ctx.member.id,
      })));
    }
  }
  revalidatePath("/family/meals");
  revalidatePath("/family");
}

export async function addAllowance(formData: FormData) {
  const memberId = z.string().uuid().parse(formData.get("member"));
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  if (cents == null) redirect("/family?error=Add%20an%20amount");
  const ctx = await requireContext();
  if (!ctx.members.some((member) => member.id === memberId)) redirect("/family");
  const supabase = await createServer();
  const today = localDate(new Date(), ctx.household.time_zone);
  await supabase.from("allowance_entries").insert({
    household_id: ctx.household.id,
    member_id: memberId,
    amount_cents: formData.get("direction") === "spent" ? -cents : cents,
    note: String(formData.get("note") ?? "").slice(0, 80) || null,
    occurred_on: today,
    created_by: ctx.member.id,
  });
  revalidatePath("/family");
}
