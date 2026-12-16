"use server";

import { createHash, randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ensureChecking } from "@/lib/checking";
import { nextAfterCompletion, nextFixedDue } from "@/lib/recurrence";
import { hideCard, moveCard, packHomeCards, type CardId } from "@/lib/ranking";
import { parseQuickAdd, type QuickKind } from "@/lib/parser";
import { logEvent } from "@/lib/logger";
import { requireContext } from "@/lib/session";
import { forgetUndo, rememberUndo } from "@/lib/undo";
import { createClient as createServer } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

const KINDS = ["task", "event", "list_item", "bill", "note", "deposit", "payment"] as const;

function fail(message: string): never {
  redirect(`/?error=${encodeURIComponent(message)}`);
}

export async function signOut() {
  const supabase = await createServer();
  await supabase.auth.signOut();
  redirect("/sign-in");
}

export async function createHousehold(formData: FormData) {
  const name = z.string().trim().min(1).max(80).parse(String(formData.get("household") ?? ""));
  const display = z.string().trim().min(1).max(40).parse(String(formData.get("name") ?? ""));
  const supabase = await createServer();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/sign-in");
  const { data: hid, error } = await supabase.schema("app").rpc("create_household", {
    p_name: name,
    p_display_name: display,
    p_time_zone: "America/Chicago",
  });
  if (error || !hid) redirect(`/onboarding?error=${encodeURIComponent(error?.message ?? "Could not create the household")}`);
  const known = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"];
  if (known.includes(display.toLowerCase())) {
    await supabase.from("members").update({ color_key: display.toLowerCase() }).eq("household_id", hid).eq("user_id", userData.user.id);
  }
  const colors = ["zayn", "judah", "maizy", "mclaren", "seth", "taylor"];
  const kids = formData.getAll("kid").map((value) => String(value).trim()).filter(Boolean).slice(0, 8);
  for (const [index, kid] of kids.entries()) {
    const { error: kidError } = await supabase.from("members").insert({
      household_id: hid,
      role: "child",
      display_name: kid.slice(0, 40),
      color_key: colors[index] ?? "seth",
      user_id: null,
      sort_order: index + 1,
    });
    if (kidError) redirect(`/onboarding?error=${encodeURIComponent(kidError.message)}`);
  }
  await supabase.from("households").update({ setup_completed_at: new Date().toISOString() }).eq("id", hid);
  redirect("/");
}

export async function acceptInvite(formData: FormData) {
  const token = z.string().min(10).parse(formData.get("token"));
  const name = z.string().trim().min(1).max(40).parse(formData.get("name"));
  const supabase = await createServer();
  const { error } = await supabase.schema("app").rpc("accept_invite", { p_token: token, p_display_name: name });
  if (error) redirect(`/invite/${token}?error=${encodeURIComponent(error.message)}`);
  redirect("/");
}

export async function createInvite(formData: FormData) {
  const email = z.string().trim().email().parse(formData.get("email")).toLowerCase();
  const ctx = await requireContext();
  if (ctx.member.role !== "adult") redirect("/profile?error=Only%20adults%20can%20invite");
  const supabase = await createServer();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { error } = await supabase.from("household_invites").insert({
    household_id: ctx.household.id,
    email,
    token_hash: tokenHash,
    invited_by: ctx.member.id,
  });
  if (error) redirect("/profile?error=Couldn't%20create%20the%20invite");
  await supabase.schema("app").rpc("log_activity", {
    p_household: ctx.household.id,
    p_verb: "created",
    p_entity_type: "invite",
    p_entity_id: null,
    p_summary: `${ctx.member.display_name} invited a partner`,
  });
  redirect(`/profile?invite=${encodeURIComponent(token)}`);
}

export async function saveAppearance(formData: FormData) {
  const theme = z.enum(["system", "light", "dark"]).parse(formData.get("theme"));
  const ctx = await requireContext();
  const supabase = await createServer();
  await supabase.from("member_preferences").update({ theme }).eq("member_id", ctx.member.id);
  revalidatePath("/", "layout");
}

export async function saveNotifications(formData: FormData) {
  const ctx = await requireContext();
  const start = z.string().regex(/^\d{2}:\d{2}/).parse(formData.get("quiet_start"));
  const end = z.string().regex(/^\d{2}:\d{2}/).parse(formData.get("quiet_end"));
  const digest = z.string().regex(/^\d{2}:\d{2}/).parse(formData.get("digest"));
  const supabase = await createServer();
  await supabase
    .from("member_preferences")
    .update({
      quiet_hours_start: start.slice(0, 5),
      quiet_hours_end: end.slice(0, 5),
      digest_morning_at: digest.slice(0, 5),
      notify: {
        events: formData.get("notify_events") === "on",
        tasks: formData.get("notify_tasks") === "on",
        bills: formData.get("notify_bills") === "on",
      },
    })
    .eq("member_id", ctx.member.id);
  revalidatePath("/profile");
}

export async function saveCards(formData: FormData) {
  const id = z.enum(["next_up", "overdue", "bills_before_payday", "left_until_payday", "dinner", "church_and_kids", "on_the_list", "goals", "recent_updates"]).parse(formData.get("id")) as CardId;
  const op = z.enum(["up", "down", "hide"]).parse(formData.get("op"));
  const visible = z.array(z.string()).parse(JSON.parse(String(formData.get("visible")))) as CardId[];
  const ctx = await requireContext();
  const next = op === "hide" ? hideCard(ctx.prefs.home_cards, id, visible) : moveCard(ctx.prefs.home_cards, id, op === "up" ? -1 : 1, visible);
  const supabase = await createServer();
  await supabase.from("member_preferences").update({ home_cards: packHomeCards(next) }).eq("member_id", ctx.member.id);
  revalidatePath("/");
}

export async function saveDinner(formData: FormData) {
  const note = z.string().trim().max(140).parse(formData.get("dinner") ?? "");
  const ctx = await requireContext();
  const today = localDate(new Date(), ctx.household.time_zone);
  const supabase = await createServer();
  await supabase.from("households").update({ dinner_note: note || null, dinner_on: note ? today : null }).eq("id", ctx.household.id);
  revalidatePath("/");
}

export async function saveMember(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("id"));
  const display = z.string().trim().min(1).max(40).parse(formData.get("name"));
  const color = z.enum(["seth", "taylor", "zayn", "judah", "maizy", "mclaren"]).parse(formData.get("color"));
  const birthdate = String(formData.get("birthdate") ?? "");
  const notes = z.string().max(500).parse(formData.get("notes") ?? "");
  const ctx = await requireContext();
  if (ctx.member.role !== "adult") redirect("/family/profiles");
  const supabase = await createServer();
  await supabase
    .from("members")
    .update({
      display_name: display,
      color_key: color,
      birthdate: birthdate || null,
      notes: notes || null,
    })
    .eq("id", id)
    .eq("household_id", ctx.household.id);
  revalidatePath("/family/profiles");
}

export async function payBill(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("payment"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const today = localDate(new Date(), ctx.household.time_zone);
  const { data: payment } = await supabase.from("bill_payments").select("id, amount_cents, bill_id").eq("id", id).eq("household_id", ctx.household.id).maybeSingle();
  if (!payment) redirect("/money?error=That%20bill%20is%20gone");
  const { error } = await supabase
    .from("bill_payments")
    .update({ status: "paid", paid_on: today, paid_by: ctx.member.id })
    .eq("id", id);
  if (error) {
    logEvent("write_failed", { entity: "bill_payment" });
    redirect("/money?error=Couldn't%20mark%20that%20paid");
  }
  const { data: bill } = await supabase.from("bills").select("name").eq("id", payment.bill_id).maybeSingle();
  const accountId = await ensureChecking(supabase, ctx.household.id, ctx.member.id);
  if (accountId) {
    const { data: txn, error: txnError } = await supabase
      .from("transactions")
      .insert({
        household_id: ctx.household.id,
        account_id: accountId,
        occurred_on: today,
        amount_cents: -Number(payment.amount_cents),
        payee: bill?.name ?? "Bill",
        bill_payment_id: id,
        source: "manual",
        created_by: ctx.member.id,
        cleared: false,
      })
      .select("id")
      .single();
    if (!txnError && txn) await supabase.from("bill_payments").update({ transaction_id: txn.id }).eq("id", id);
  }
  await supabase.schema("app").rpc("log_activity", {
    p_household: ctx.household.id,
    p_verb: "paid",
    p_entity_type: "bill_payment",
    p_entity_id: id,
    p_summary: `${ctx.member.display_name} marked a bill paid`,
  });
  revalidatePath("/");
  revalidatePath("/money");
}

export async function completeChore(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("task"));
  const ctx = await requireContext();
  const supabase = await createServer();
  const { data: task } = await supabase.from("tasks").select("id, due_date, rrule, recurrence_mode").eq("id", id).maybeSingle();
  if (!task) redirect("/today?error=That%20chore%20is%20gone");
  const today = localDate(new Date(), ctx.household.time_zone);
  const occurrence = task.due_date ?? today;
  let nextDue: string | null = null;
  if (task.rrule) {
    nextDue = task.recurrence_mode === "after_completion" ? nextAfterCompletion(task.rrule, today) : nextFixedDue(task.rrule, occurrence);
  }
  const { error } = await supabase.schema("app").rpc("complete_task", {
    p_task: id,
    p_occurrence: occurrence,
    p_next_due: nextDue,
  });
  if (error) {
    logEvent("write_failed", { entity: "task" });
    redirect("/today?error=Couldn't%20save%20that.%20Nothing%20was%20changed.");
  }
  revalidatePath("/today");
  revalidatePath("/");
}

export async function quickAdd(formData: FormData) {
  const text = z.string().trim().min(1).max(200).parse(formData.get("text"));
  const forcedRaw = String(formData.get("kind") ?? "");
  const forced = (KINDS as readonly string[]).includes(forcedRaw) ? (forcedRaw as QuickKind) : undefined;
  const ctx = await requireContext();
  const supabase = await createServer();
  const parsed = parseQuickAdd(text, {
    now: new Date(),
    timeZone: ctx.household.time_zone,
    members: ctx.members.map((member) => ({ id: member.id, displayName: member.display_name })),
    forcedKind: forced,
  });
  const pickedPerson = String(formData.get("person") ?? "");
  if (!parsed.memberId && pickedPerson) {
    const found = ctx.members.find((member) => member.id === pickedPerson);
    if (found) {
      parsed.memberId = found.id;
      parsed.memberName = found.display_name;
    }
  }
  const pickedRepeat = String(formData.get("repeat") ?? "");
  if (!parsed.rrule && pickedRepeat.startsWith("FREQ=")) parsed.rrule = pickedRepeat;
  const today = localDate(new Date(), ctx.household.time_zone);

  if (parsed.kind === "event") {
    if (!parsed.startsAt || !parsed.date) redirect("/?error=Add%20a%20day%20or%20a%20time%20for%20an%20event");
    const ends = new Date(new Date(parsed.startsAt).getTime() + 60 * 60 * 1000).toISOString();
    const { data: event, error } = await supabase
      .from("events")
      .insert({
        household_id: ctx.household.id,
        title: parsed.title,
        all_day: false,
        starts_at: parsed.startsAt,
        ends_at: ends,
        time_zone: ctx.household.time_zone,
        category: "family",
        visibility: "household",
        owner_member_id: ctx.member.id,
        rrule: parsed.rrule,
      })
      .select("id")
      .single();
    if (error || !event) fail("Couldn't save that. Nothing was changed.");
    if (parsed.memberId) await supabase.from("event_members").insert({ event_id: event.id, member_id: parsed.memberId });
  } else if (parsed.kind === "task") {
    const { data: task, error } = await supabase
      .from("tasks")
      .insert({
        household_id: ctx.household.id,
        title: parsed.title,
        due_date: parsed.date ?? today,
        visibility: "household",
        owner_member_id: ctx.member.id,
        is_chore: Boolean(parsed.rrule),
        rrule: parsed.rrule,
      })
      .select("id")
      .single();
    if (error || !task) fail("Couldn't save that. Nothing was changed.");
    if (parsed.memberId) await supabase.from("task_assignees").insert({ task_id: task.id, member_id: parsed.memberId });
  } else if (parsed.kind === "list_item") {
    let listId = String(formData.get("list") ?? "");
    if (!listId) {
      const { data: existing } = await supabase.from("lists").select("id").eq("household_id", ctx.household.id).limit(1).maybeSingle();
      listId = existing?.id ?? "";
    }
    if (!listId) {
      const { data: created, error } = await supabase
        .from("lists")
        .insert({ household_id: ctx.household.id, name: "Groceries", kind: "shopping", visibility: "household", owner_member_id: ctx.member.id })
        .select("id")
        .single();
      if (error || !created) fail("Couldn't save that. Nothing was changed.");
      listId = created.id;
    }
    const { error } = await supabase.from("list_items").insert({
      list_id: listId,
      household_id: ctx.household.id,
      name: parsed.title,
      added_by: ctx.member.id,
    });
    if (error) fail("Couldn't save that. Nothing was changed.");
  } else if (parsed.kind === "bill") {
    const amount = parsed.amountCents ?? 0;
    const due = parsed.date ?? today;
    const { data: bill, error } = await supabase
      .from("bills")
      .insert({
        household_id: ctx.household.id,
        name: parsed.title,
        amount_cents: amount,
        next_due_date: due,
        rrule: parsed.rrule,
        visibility: "household",
        owner_member_id: ctx.member.id,
      })
      .select("id")
      .single();
    if (error || !bill) fail("Couldn't save that. Nothing was changed.");
    await supabase.from("bill_payments").insert({
      bill_id: bill.id,
      household_id: ctx.household.id,
      due_date: due,
      amount_cents: amount,
      status: "unpaid",
    });
  } else if (parsed.kind === "deposit" || parsed.kind === "payment") {
    const amount = parsed.amountCents ?? 0;
    if (amount <= 0) fail("Add an amount, like deposit 200 or $45 gas.");
    const accountId = await ensureChecking(supabase, ctx.household.id, ctx.member.id);
    if (!accountId) fail("Couldn't open checking.");
    const { error } = await supabase.from("transactions").insert({
      household_id: ctx.household.id,
      account_id: accountId,
      occurred_on: parsed.date ?? today,
      amount_cents: parsed.kind === "deposit" ? amount : -amount,
      payee: parsed.title,
      note: null,
      member_id: parsed.memberId,
      source: "manual",
      created_by: ctx.member.id,
      cleared: false,
    });
    if (error) fail("Couldn't save that. Nothing was changed.");
  } else {
    const { error } = await supabase.from("inbox_items").insert({
      household_id: ctx.household.id,
      body: text.trim(),
      created_by: ctx.member.id,
    });
    if (error) fail("Couldn't save that. Nothing was changed.");
  }

  await supabase.schema("app").rpc("log_activity", {
    p_household: ctx.household.id,
    p_verb: "created",
    p_entity_type: parsed.kind,
    p_entity_id: null,
    p_summary: `${ctx.member.display_name} added ${parsed.title}`,
  });
  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/money");
  revalidatePath("/family");
  const money = parsed.kind === "bill" || parsed.kind === "deposit" || parsed.kind === "payment";
  redirect(parsed.kind === "event" || parsed.kind === "task" ? "/today" : money ? "/money" : parsed.kind === "note" ? "/family/inbox" : "/family/lists");
}

export async function saveEvent(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const title = z.string().trim().min(1).max(140).parse(formData.get("title"));
  const allDay = formData.get("all_day") === "on";
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get("date"));
  const time = String(formData.get("time") ?? "17:30");
  const location = String(formData.get("location") ?? "").slice(0, 140);
  const notes = String(formData.get("notes") ?? "").slice(0, 1000);
  const repeat = String(formData.get("repeat") ?? "none");
  const scope = String(formData.get("scope") ?? "series");
  const eventId = String(formData.get("event_id") ?? "");
  const original = String(formData.get("original_start") ?? "");
  const memberIds = formData.getAll("member").map(String).filter(id => ctx.members.some(m=>m.id===id));
  const repeatMap: Record<string, string | null> = {
    none: null,
    daily: "FREQ=DAILY",
    weekly: "FREQ=WEEKLY",
    biweekly: "FREQ=WEEKLY;INTERVAL=2",
    monthly: "FREQ=MONTHLY",
    yearly: "FREQ=YEARLY",
    "tue-thu": "FREQ=WEEKLY;BYDAY=TU,TH",
  };
  const rrule = repeat.startsWith("FREQ=") ? repeat : (repeatMap[repeat] ?? null);
  const [hour, minute] = time.split(":").map(Number);
  const { fromZonedTime } = await import("date-fns-tz");
  const starts = fromZonedTime(`${date}T${String(hour).padStart(2, "0")}:${String(minute ?? 0).padStart(2, "0")}:00`, ctx.household.time_zone);
  const { data: prior } = eventId ? await supabase.from("events")
    .select("starts_at,ends_at,start_date,end_date,rrule")
    .eq("id",eventId).eq("household_id",ctx.household.id).is("deleted_at",null).maybeSingle() : { data: null };
  if (eventId && !prior) redirect("/today?error=Event%20unavailable");
  const minutes = Number(formData.get("duration"));
  const duration = prior?.ends_at && prior.starts_at ? Date.parse(prior.ends_at) - Date.parse(prior.starts_at) : ([15,30,45,60,90,120,180,240].includes(minutes) ? minutes : 60)*60000;
  const ends = new Date(starts.getTime() + duration);

  if (eventId && scope === "one" && original) {
    const { error } = await supabase.from("event_overrides").upsert(
      {
        event_id: eventId,
        household_id: ctx.household.id,
        original_start: original,
        is_cancelled: formData.get("cancel") === "on",
        title,
        starts_at: allDay ? null : starts.toISOString(),
        ends_at: allDay ? null : ends.toISOString(),
        location: location || null,
        notes: notes || null,
      },
      { onConflict: "event_id,original_start" },
    );
    if (error) redirect("/today?error=Couldn't%20save%20that%20change");
  } else if (eventId) {
    // Keep the original series anchor when editing a later occurrence.
    const first = prior?.rrule ? (prior.start_date ?? localDate(new Date(prior.starts_at),ctx.household.time_zone)) : date;
    const seriesStart = fromZonedTime(first + "T" + time + ":00",ctx.household.time_zone);
    const days = prior?.start_date && prior.end_date ? (Date.parse(prior.end_date)-Date.parse(prior.start_date))/86400000 : 1;
    const patch = allDay
      ? { start_date:first, end_date:new Date(Date.parse(first)+days*86400000).toISOString().slice(0,10) }
      : { starts_at:seriesStart.toISOString(), ends_at:new Date(seriesStart.getTime()+duration).toISOString() };
    const { error } = await supabase.from("events").update({
      ...patch, title, location:location || null, notes:notes || null
    }).eq("id",eventId).eq("household_id",ctx.household.id);
    if (error) redirect("/today?error=Could%20not%20save%20event");
  } else {
    const shared = {
      household_id: ctx.household.id,
      title,
      time_zone: ctx.household.time_zone,
      rrule,
      location: location || null,
      notes: notes || null,
      visibility: "household" as const,
      owner_member_id: ctx.member.id,
    };
    const { data: event, error } = await supabase
      .from("events")
      .insert(
        allDay
          ? { ...shared, all_day: true, start_date: date, end_date: nextDay(date) }
          : { ...shared, all_day: false, starts_at: starts.toISOString(), ends_at: ends.toISOString() },
      )
      .select("id")
      .single();
    if (error || !event) redirect("/today?error=Couldn't%20save%20that%20event");
    if (memberIds.length) {
      await supabase.from("event_members").insert(memberIds.map((memberId) => ({ event_id: event.id, member_id: memberId })));
    }
  }
  revalidatePath("/today");
  revalidatePath("/");
  redirect("/today?date=" + date);
}

export async function deleteEvent(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("event_id"));
  const scope = String(formData.get("scope") ?? "series");
  const original = String(formData.get("original_start") ?? "");
  const ctx = await requireContext();
  const supabase = await createServer();
  if (scope === "one" && original) {
    await supabase.from("event_overrides").upsert(
      {
        event_id: id,
        household_id: ctx.household.id,
        original_start: original,
        is_cancelled: true,
      },
      { onConflict: "event_id,original_start" },
    );
  } else {
    await supabase.from("events").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("household_id", ctx.household.id);
  }
  await rememberUndo({ kind: "event", id, scope, original, householdId: ctx.household.id });
  revalidatePath("/today");
  revalidatePath("/");
}

export async function restoreUndo(formData: FormData) {
  const ctx = await requireContext();
  const supabase = await createServer();
  const raw = String(formData.get("payload") ?? "");
  const data = JSON.parse(raw) as {
    kind?: string;
    id?: string;
    scope?: string;
    original?: string;
    householdId?: string;
    bill?: Record<string, unknown>;
    payments?: Record<string, unknown>[];
  };
  if (data.householdId && data.householdId !== ctx.household.id) return;
  if (data.kind === "event" && data.id) {
    if (data.scope === "one" && data.original) {
      await supabase.from("event_overrides").delete().eq("event_id", data.id).eq("household_id", ctx.household.id).eq("original_start", data.original);
    } else {
      await supabase.from("events").update({ deleted_at: null }).eq("id", data.id).eq("household_id", ctx.household.id);
    }
  }
  if (data.kind === "bill" && data.bill) {
    await supabase.from("bills").insert(data.bill);
    if (data.payments?.length) await supabase.from("bill_payments").insert(data.payments);
  }
  await forgetUndo();
  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/money");
}

export async function convertInbox(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("id"));
  const kind = z.enum(["task", "event", "list_item"]).parse(formData.get("kind"));
  await requireContext();
  const supabase = await createServer();
  const { data: item } = await supabase.from("inbox_items").select("body").eq("id", id).maybeSingle();
  if (!item) redirect("/family/inbox");
  const data = new FormData();
  data.set("text", item.body);
  data.set("kind", kind);
  await supabase.from("inbox_items").update({ processed_at: new Date().toISOString(), converted_type: kind }).eq("id", id);
  await quickAdd(data);
}

function nextDay(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + 1, 12));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}
