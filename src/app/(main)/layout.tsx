import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { requireContext } from "@/lib/session";
import { readUndo } from "@/lib/undo";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  if (!ctx.household.setup_completed_at) redirect("/setup");
  const undo = await readUndo();
  return <Shell ctx={ctx} undo={undo}>{children}</Shell>;
}
