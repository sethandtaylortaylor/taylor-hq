"use client";

import { useState } from "react";
import { QuickAddForm } from "@/components/quick-add-form";

const ITEMS = ["Event", "Bill", "Payment", "Deposit", "Task", "Grocery", "Note"] as const;

export function AddMenu({ members, timeZone }: { members: { id: string; display_name: string }[]; timeZone: string }) {
  const [panel, setPanel] = useState<(typeof ITEMS)[number]>("Note");
  return (
    <div id="quick-add" popover="auto" className="sheet">
      <p className="eyebrow">Add</p>
      <div className="chip-row" role="group" aria-label="Add menu">
        {ITEMS.map((item) => (
          <button key={item} className={panel === item ? "chip on" : "chip"} type="button" aria-pressed={panel === item} onClick={() => setPanel(item)}>{item}</button>
        ))}
      </div>
      <p className="meta" data-testid="add-panel">{panel}</p>
      {panel === "Bill" ? <p className="meta"><a href="/money?view=bills">Add a bill on Money</a></p> : null}
      {panel === "Payment" || panel === "Deposit" ? <p className="meta"><a href="/money">Record it in the register</a></p> : null}
      {panel === "Event" || panel === "Task" ? <p className="meta"><a href="/today">Add it on Today</a></p> : null}
      {panel === "Grocery" ? <p className="meta"><a href="/family">Open a list</a></p> : null}
      <QuickAddForm members={members} timeZone={timeZone} />
    </div>
  );
}
