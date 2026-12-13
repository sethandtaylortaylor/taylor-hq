import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { CardPref } from "@/lib/ranking";

export type MemberRow = {
  id: string;
  household_id: string;
  user_id: string | null;
  role: "adult" | "child";
  display_name: string;
  color_key: string;
  birthdate: string | null;
  notes: string | null;
  sort_order: number;
};

export type HouseholdRow = {
  id: string;
  name: string;
  time_zone: string;
  week_start: number;
  dinner_note: string | null;
  dinner_on: string | null;
};

export type PrefsRow = {
  member_id: string;
  theme: "system" | "light" | "dark";
  home_cards: CardPref[];
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  digest_morning_at: string | null;
  notify: Record<string, boolean>;
};

export type AppContext = {
  userId: string;
  email: string;
  member: MemberRow;
  household: HouseholdRow;
  members: MemberRow[];
  prefs: PrefsRow;
};

export async function getUserClient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export async function requireContext(): Promise<AppContext> {
  const { supabase, user } = await getUserClient();
  if (!user) redirect("/sign-in");
  const { data: member } = await supabase
    .from("members")
    .select("id, household_id, user_id, role, display_name, color_key, birthdate, notes, sort_order")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (!member) redirect("/onboarding");

  const [{ data: household }, { data: members }, { data: prefs }] = await Promise.all([
    supabase.from("households").select("id, name, time_zone, week_start, dinner_note, dinner_on").eq("id", member.household_id).single(),
    supabase
      .from("members")
      .select("id, household_id, user_id, role, display_name, color_key, birthdate, notes, sort_order")
      .eq("household_id", member.household_id)
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("member_preferences")
      .select("member_id, theme, home_cards, quiet_hours_start, quiet_hours_end, digest_morning_at, notify")
      .eq("member_id", member.id)
      .maybeSingle(),
  ]);
  if (!household) redirect("/onboarding");
  return {
    userId: user.id,
    email: user.email ?? "",
    member: member as MemberRow,
    household: household as HouseholdRow,
    members: (members ?? []) as MemberRow[],
    prefs: {
      member_id: member.id,
      theme: (prefs?.theme as PrefsRow["theme"]) ?? "system",
      home_cards: Array.isArray(prefs?.home_cards) ? (prefs.home_cards as CardPref[]) : [],
      quiet_hours_start: prefs?.quiet_hours_start ?? "21:30",
      quiet_hours_end: prefs?.quiet_hours_end ?? "06:30",
      digest_morning_at: prefs?.digest_morning_at ?? "06:45",
      notify: (prefs?.notify as Record<string, boolean>) ?? {},
    },
  };
}

export async function originFromHeaders(): Promise<string> {
  const { headers } = await import("next/headers");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "127.0.0.1:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}
