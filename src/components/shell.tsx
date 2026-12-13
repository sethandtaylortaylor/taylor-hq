import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { quickAdd } from "@/app/actions";
import { Avatar } from "@/components/bits";
import { Nav } from "@/components/nav";
import { ErrorNote, ThemeSync } from "@/components/offline";
import type { AppContext } from "@/lib/session";

export function Shell({ ctx, children }: { ctx: AppContext; children: React.ReactNode }) {
  return (
    <>
      <ThemeSync theme={ctx.prefs.theme} />
      <div className="screen">
        <header className="top">
          <p className="brand">Taylor HQ</p>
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
        <form action={quickAdd}>
          <label className="field">
            <span>Say it simply</span>
            <textarea name="text" required placeholder="Tue 5:30 practice @Judah" aria-label="Quick add text" />
          </label>
          <div className="chip-row">
            <button className="primary" type="submit">Add</button>
            <button className="chip" type="submit" name="kind" value="task">Task</button>
            <button className="chip" type="submit" name="kind" value="event">Event</button>
            <button className="chip" type="submit" name="kind" value="list_item">List item</button>
            <button className="chip" type="submit" name="kind" value="bill">Bill</button>
            <button className="chip" type="submit" name="kind" value="note">Note</button>
          </div>
        </form>
      </div>
    </>
  );
}
