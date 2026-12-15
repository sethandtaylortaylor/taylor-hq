"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
  Heart,
  Receipt,
  ShoppingCart,
  SquareCheck,
  StickyNote,
  Utensils,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { quickAdd } from "@/app/actions";
import { addPrayer, saveMeal } from "@/app/family/actions";
import { addBill } from "@/app/money/actions";
import { QuickAddForm } from "@/components/quick-add-form";
import { localDate } from "@/lib/time";

const TILES = [
  { name: "Event", icon: Calendar, kind: "event" },
  { name: "Bill", icon: Receipt, kind: "bill" },
  { name: "Payment", icon: ArrowDownLeft, kind: "payment" },
  { name: "Deposit", icon: ArrowUpRight, kind: "deposit" },
  { name: "Task", icon: SquareCheck, kind: "task" },
  { name: "Grocery", icon: ShoppingCart, kind: "grocery" },
  { name: "Meal", icon: Utensils, kind: "meal" },
  { name: "Prayer", icon: Heart, kind: "prayer" },
  { name: "Note", icon: StickyNote, kind: "note" },
] as const;

type TileName = (typeof TILES)[number]["name"];

function clockLabel(value: string): string {
  const [hourRaw, minuteRaw] = value.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return "";
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function AddMenu({ members, timeZone }: { members: { id: string; display_name: string }[]; timeZone: string }) {
  const [panel, setPanel] = useState<TileName | null>(null);
  const today = useMemo(() => localDate(new Date(), timeZone), [timeZone]);
  const tile = TILES.find((item) => item.name === panel);
  return (
    <div id="quick-add" popover="auto" className="sheet add-sheet">
      <p className="eyebrow">Add</p>
      <QuickAddForm members={members} timeZone={timeZone} plain />
      <div className="add-grid" role="group" aria-label="Add menu">
        {TILES.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.name} className={panel === item.name ? "add-tile on" : "add-tile"} type="button" aria-pressed={panel === item.name} onClick={() => setPanel(item.name)}>
              <Icon size={22} strokeWidth={1.75} aria-hidden />
              {item.name}
            </button>
          );
        })}
      </div>
      {tile ? (
        <section className="add-detail">
          <p className="eyebrow" data-testid="add-panel">{tile.name}</p>
          {tile.kind === "bill" ? (
            <form action={addBill}>
              <label className="field"><span>Name</span><input name="name" required aria-label="Bill name" placeholder="Bill name" /></label>
              <label className="field"><span>Amount</span><input name="amount" inputMode="decimal" required aria-label="Bill amount" placeholder="0.00" /></label>
              <label className="field"><span>Due</span><input name="due" type="date" required defaultValue={today} aria-label="Next due" /></label>
              <input type="hidden" name="repeat" value="monthly" />
              <button className="primary" type="submit">Save bill</button>
            </form>
          ) : null}
          {tile.kind === "meal" ? (
            <form action={saveMeal}>
              <label className="field"><span>Dinner</span><input name="title" required aria-label="Meal title" /></label>
              <input type="hidden" name="date" value={today} />
              <label className="field"><span>Ingredients</span><textarea name="ingredients" aria-label="Ingredients" /></label>
              <button className="primary" type="submit">Save meal</button>
            </form>
          ) : null}
          {tile.kind === "prayer" ? (
            <form action={addPrayer}>
              <label className="field"><span>Request</span><input name="body" required aria-label="Prayer request" /></label>
              <button className="primary" type="submit">Add request</button>
            </form>
          ) : null}
          {tile.kind === "event" || tile.kind === "task" || tile.kind === "grocery" || tile.kind === "note" || tile.kind === "payment" || tile.kind === "deposit" ? (
            <PhraseForm kind={tile.kind} today={today} />
          ) : null}
        </section>
      ) : <p className="meta" data-testid="add-panel">Choose a type, or type it above.</p>}
    </div>
  );
}

function PhraseForm({ kind, today }: { kind: "event" | "task" | "grocery" | "note" | "payment" | "deposit"; today: string }) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [time, setTime] = useState("17:30");
  const text = kind === "event"
    ? `${title} ${clockLabel(time)}`.trim()
    : kind === "payment"
      ? `$${amount} ${title}`.trim()
      : kind === "deposit"
        ? `deposit ${amount} ${title}`.trim()
        : title;
  return (
    <form action={quickAdd}>
      <input type="hidden" name="kind" value={kind === "grocery" ? "list_item" : kind} />
      <input type="hidden" name="text" value={text} />
      {kind === "payment" || kind === "deposit" ? (
        <label className="field"><span>Amount</span><input inputMode="decimal" required aria-label={`${kind} amount`} value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      ) : null}
      <label className="field"><span>{kind === "note" ? "Note" : "Name"}</span><input required aria-label={kind === "event" ? "Event title" : `${kind} name`} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      {kind === "event" ? (
        <label className="field"><span>Time</span><input type="time" aria-label="Event time" value={time} onChange={(event) => setTime(event.target.value)} /></label>
      ) : null}
      {kind === "task" ? <input type="hidden" name="date" value={today} /> : null}
      <button className="primary" type="submit">Save {kind}</button>
    </form>
  );
}
