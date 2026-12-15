import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/bits";
import { AddMenu } from "@/components/add-menu";
import { Nav } from "@/components/nav";
import { ErrorNote, ThemeSync } from "@/components/offline";
import { HeaderToolsProvider } from "@/components/screen-header";
import { UndoToast } from "@/components/undo-toast";
import type { AppContext } from "@/lib/session";

export function Shell({ ctx, undo, children }: { ctx: AppContext; undo?: string | null; children: React.ReactNode }) {
  return (
    <>
      <ThemeSync theme={ctx.prefs.theme} />
      <HeaderToolsProvider tools={
        <Link href="/profile" aria-label="Profile and settings">
          <Avatar name={ctx.member.display_name} color={ctx.member.color_key} size={36} />
        </Link>
      }>
      <div className="screen">
        <Suspense fallback={null}>
          <ErrorNote />
        </Suspense>
        <main>{children}</main>
      </div>
      </HeaderToolsProvider>
      <div className="dock">
        <Nav />
        <button className="plus" popoverTarget="quick-add" aria-label="Quick add" data-testid="quick-add">
          <Plus size={26} strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      <AddMenu members={ctx.members} timeZone={ctx.household.time_zone} />
      <UndoToast raw={undo ?? null} />
    </>
  );
}
