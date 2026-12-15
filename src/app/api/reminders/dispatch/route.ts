import { NextResponse } from "next/server";
import { buildDigest, digestIsDue, planReminder } from "@/lib/reminders";
import { createAdmin } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/logger";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdmin();
  const now = new Date();
  const { data: reminders } = await admin.from("reminders").select("id, remind_at, last_sent_at, snoozed_until, household_id, recipient_member_id, message").is("last_sent_at", null).limit(100);
  const { data: prefs } = await admin.from("member_preferences").select("member_id, household_id, quiet_hours_start, quiet_hours_end, digest_morning_at, last_digest_on");
  const { data: households } = await admin.from("households").select("id, time_zone");
  const zones = new Map((households ?? []).map((household) => [household.id, household.time_zone as string]));
  const prefByMember = new Map((prefs ?? []).map((pref) => [pref.member_id, pref]));
  let sent = 0;
  let skippedQuiet = 0;
  for (const reminder of reminders ?? []) {
    const pref = prefByMember.get(reminder.recipient_member_id);
    const plan = planReminder({
      id: reminder.id,
      remindAt: reminder.remind_at,
      lastSentAt: reminder.last_sent_at,
      snoozedUntil: reminder.snoozed_until,
      now,
      quietStart: String(pref?.quiet_hours_start ?? "21:30").slice(0, 5),
      quietEnd: String(pref?.quiet_hours_end ?? "06:30").slice(0, 5),
      timeZone: zones.get(reminder.household_id) ?? "America/Chicago",
    });
    if (!plan.send) {
      if (plan.reason === "quiet_hours") skippedQuiet += 1;
      continue;
    }
    sent += 1;
    await admin.from("reminders").update({ last_sent_at: now.toISOString() }).eq("id", reminder.id);
  }
  let digests = 0;
  for (const pref of prefs ?? []) {
    const zone = zones.get(pref.household_id) ?? "America/Chicago";
    if (!digestIsDue(now, String(pref.digest_morning_at ?? "06:45").slice(0, 5), zone, pref.last_digest_on, String(pref.quiet_hours_start ?? "21:30").slice(0, 5), String(pref.quiet_hours_end ?? "06:30").slice(0, 5))) continue;
    const body = buildDigest({ dateLabel: "Today", events: [], tasks: [], bills: [] });
    digests += 1;
    await admin.from("member_preferences").update({ last_digest_on: now.toISOString().slice(0, 10) }).eq("member_id", pref.member_id);
    logEvent("digest_planned", { memberId: pref.member_id, bytes: body.length });
  }
  return NextResponse.json({ sent, skippedQuiet, digests });
}
