import type { SupabaseClient } from "@supabase/supabase-js";

export function dollarsToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** The household's single checking account. Creates one at a zero opening balance when missing. */
export async function ensureChecking(supabase: SupabaseClient, householdId: string, memberId: string): Promise<string | null> {
  const { data } = await supabase
    .from("accounts")
    .select("id")
    .eq("household_id", householdId)
    .eq("kind", "checking")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (data?.id) return data.id as string;
  const { data: created, error } = await supabase
    .from("accounts")
    .insert({
      household_id: householdId,
      name: "Checking",
      kind: "checking",
      balance_cents: 0,
      is_cashflow: true,
      visibility: "household",
      owner_member_id: memberId,
    })
    .select("id")
    .single();
  if (error || !created) return null;
  return created.id as string;
}
