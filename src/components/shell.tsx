import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/bits";
import { QuickAddForm } from "@/components/quick-add-form";
import { Nav } from "@/components/nav";
import { ErrorNote, ThemeSync } from "@/components/offline";
import type { AppContext } from "@/lib/session";

export function Shell({ ctx, children }: { ctx: AppContext; children: React.ReactNode }) {
  return (
    <>
      <ThemeSync theme={ctx.prefs.theme} />
      <div className="screen">
        <header className="top">
          <Link href="/profile" aria-label="Profile and settings">
            <Avatar name={ctx.member.display_name} color={ctx.member.color_key} />
          </Link>
        </header>
        <Suspense fallback={null}>
          <ErrorNote />
        </Suspense>
        <main>{children}</main>
      </div>
      <div className="dock">
        <Nav />
        <button className="plus" popoverTarget="quick-add" aria-label="Quick add" data-testid="quick-add">
          <Plus size={26} strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      <div id="quick-add" popover="auto" className="sheet">
        <p className="eyebrow">Quick add</p>
        <h2>What needs remembering?</h2>
        <QuickAddForm members={ctx.members} timeZone={ctx.household.time_zone} />
      </div>
    </>
  );
}
