import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { requireContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  if (!ctx.household.setup_completed_at) redirect("/setup");
  return <Shell ctx={ctx}>{children}</Shell>;
}
