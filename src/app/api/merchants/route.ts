import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { recentMerchants } from "@/lib/merchants";

export async function GET() {
  const ctx = await requireContext();
  if (ctx.member.role !== "adult") return new Response(null, { status: 403 });
  const db = await createClient();
  const { data, error } = await db
    .from("transactions")
    .select("payee,budget_categories(name)")
    .eq("household_id", ctx.household.id)
    .lt("amount_cents", 0)
    .not("category_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) return new Response(null, { status: 503 });
  return Response.json(
    recentMerchants(
      (data ?? []).map((row) => {
        const c = row.budget_categories;
        return { name: row.payee ?? "", category: (Array.isArray(c) ? c[0] : c)?.name ?? "" };
      }),
    ),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
