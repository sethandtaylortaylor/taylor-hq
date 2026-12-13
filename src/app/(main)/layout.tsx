import { Shell } from "@/components/shell";
import { requireContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  return <Shell ctx={ctx}>{children}</Shell>;
}
