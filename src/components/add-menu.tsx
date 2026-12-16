"use client";

import { useRef, useState } from "react";
import {
  CalendarDays,
  Heart,
  Receipt,
  ShoppingCart,
  SquareCheck,
  StickyNote,
  Utensils,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  X,
  Wallet,
  Repeat2,
  TextCursorInput,
} from "lucide-react";
import { quickAdd, saveEvent } from "@/app/actions";
import { saveSetupChores } from "@/app/setup/actions";
import { addPrayer, saveMeal } from "@/app/family/actions";
import { addBill, saveFuturePaycheck } from "@/app/money/actions";
import { QuickAddForm } from "./quick-add-form";
import { EntryForm, Person, Submit, type People } from "./entry-form";
import { DateField, MoneyField } from "./fields";
import { localDate } from "@/lib/time";

const options = [
  ["Payment", ArrowUpRight],
  ["Deposit", ArrowDownLeft],
  ["Bill", Receipt],
  ["Paycheck", Wallet],
  ["Event", CalendarDays],
  ["Chore", Repeat2],
  ["Task", SquareCheck],
  ["Grocery", ShoppingCart],
  ["Meal", Utensils],
  ["Prayer", Heart],
  ["Note", StickyNote],
  ["Type it", TextCursorInput],
] as const;
type Panel = (typeof options)[number][0];

export function AddMenu({ members, timeZone }: { members: People; timeZone: string }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [today, setToday] = useState(() => localDate(new Date(), timeZone));
  const sheet = useRef<HTMLDivElement>(null);
  function close() {
    document.getElementById("quick-add")?.hidePopover();
    setPanel(null);
  }
  function open(next: Panel | null) {
    setPanel(next);
    if (sheet.current) sheet.current.scrollTop = 0;
  }
  const save = (action: (data: FormData) => Promise<void>) => async (data: FormData) => {
    await action(data);
    close();
  };
  return (
    <div
      id="quick-add"
      ref={sheet}
      popover="auto"
      className="sheet composer"
      onToggle={(e) => {
        if (e.newState === "closed") setPanel(null);
        else setToday(localDate(new Date(), timeZone));
      }}
    >
      <header className="composer-head">
        {panel && (
          <button aria-label="Back to choices" onClick={() => open(null)}>
            <ChevronLeft />
          </button>
        )}
        <h2 data-testid="add-panel">{panel ?? "Quick add"}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </header>
      {!panel && (
        <div className="choices" role="group" aria-label="Add menu">
          {options.map(([name, Icon]) => (
            <button type="button" key={name} onClick={() => open(name)}>
              <span>
                <Icon aria-hidden size={20} strokeWidth={1.7} />
              </span>
              {name}
            </button>
          ))}
        </div>
      )}
      {panel === "Type it" && <QuickAddForm members={members} timeZone={timeZone} plain />}
      {(panel === "Payment" || panel === "Deposit") && (
        <EntryForm
          members={members}
          today={today}
          direction={panel === "Payment" ? "payment" : "deposit"}
          close={close}
        />
      )}
      {panel === "Paycheck" && (
        <form action={save(saveFuturePaycheck)}>
          <MoneyField name="amount" label="Amount" required big />
          <label className="field">
            <span>One-time income</span>
            <input name="name" required maxLength={80} placeholder="Side job or bonus" />
          </label>
          <div className="form-pair">
            <DateField name="date" label="Pay date" today={today} defaultValue={today} required />
            <Person members={members} />
          </div>
          <p className="meta">
            Today or earlier goes straight into checking. Future pay waits for your confirmation.
          </p>
          <Submit>Save paycheck</Submit>
        </form>
      )}
      {panel === "Bill" && (
        <form action={save(addBill)}>
          <MoneyField name="amount" label="Amount" required big />
          <label className="field">
            <span>Bill name</span>
            <input name="name" required maxLength={80} placeholder="Electric" />
          </label>
          <div className="form-pair">
            <DateField name="due" label="Next due" today={today} defaultValue={today} required />
            <label className="field">
              <span>Repeat</span>
              <select name="repeat" defaultValue="monthly">
                <option value="once">Once</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </label>
          </div>
          <label className="row">
            <input name="autopay" type="checkbox" /> Autopay
          </label>
          <Submit>Save bill</Submit>
        </form>
      )}
      {panel === "Event" && (
        <form action={save(saveEvent)}>
          <label className="field">
            <span>Event title</span>
            <input name="title" required maxLength={140} />
          </label>
          <div className="form-pair">
            <DateField name="date" label="Starts" today={today} defaultValue={today} required />
            <label className="field">
              <span>Time</span>
              <input type="time" name="time" defaultValue="17:30" required />
            </label>
          </div>
          <label className="row">
            <input name="all_day" type="checkbox" /> All day
          </label>
          <div className="form-pair">
            <label className="field">
              <span>Repeat</span>
              <select name="repeat">
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Every 2 weeks</option>
                <option value="tue-thu">Tue &amp; Thu</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </label>
            <Person members={members} name="member" />
          </div>
          <label className="field">
            <span>Location</span>
            <input name="location" placeholder="Optional" />
          </label>
          <Submit>Save event</Submit>
        </form>
      )}
      {panel === "Chore" && (
        <form action={save(saveSetupChores)}>
          <input type="hidden" name="quick" value="1" />
          <label className="field">
            <span>Weekly chore</span>
            <input required name="chore_title" maxLength={200} placeholder="Take out the trash" />
          </label>
          <DateField name="chore_due" label="First due" defaultValue={today} today={today} required />
          <p className="meta">Assign to</p>
          <div className="chip-row">
            {members.map((m) => (
              <label key={m.id} className="chip">
                <input name="chore_kid_0" type="checkbox" value={m.id} />
                {m.display_name}
              </label>
            ))}
          </div>
          <Submit>Save chore</Submit>
        </form>
      )}
      {panel === "Meal" && <MealForm today={today} action={save(saveMeal)} />}
      {panel === "Prayer" && (
        <form action={save(addPrayer)}>
          <label className="field">
            <span>Request</span>
            <textarea name="body" required />
          </label>
          <Submit>Add request</Submit>
        </form>
      )}
      {(panel === "Task" || panel === "Grocery" || panel === "Note") && (
        <form action={save(quickAdd)}>
          <input
            type="hidden"
            name="kind"
            value={panel === "Task" ? "task" : panel === "Grocery" ? "list_item" : "note"}
          />
          <label className="field">
            <span>{panel === "Grocery" ? "Item" : panel}</span>
            <input name="text" maxLength={200} required />
          </label>
          {panel === "Task" && <Person members={members} />}
          <Submit>Save {panel.toLowerCase()}</Submit>
        </form>
      )}
    </div>
  );
}

export function MealForm({
  today,
  action = saveMeal,
}: {
  today: string;
  action?: (data: FormData) => Promise<void>;
}) {
  return (
    <form
      action={async (data) => {
        await action(data);
        const sheet = document.getElementById("new-meal");
        if (sheet?.matches(":popover-open")) sheet.hidePopover();
      }}
      className="meal-form"
    >
      <label className="field">
        <span>Dinner</span>
        <input name="title" required maxLength={80} placeholder="Tacos" aria-label="Meal title" />
      </label>
      <DateField name="date" label="Meal date" defaultValue={today} today={today} required />
      <label className="field">
        <span>Ingredients</span>
        <textarea name="ingredients" maxLength={1000} placeholder="One per line or separated by commas" />
      </label>
      <label className="row">
        <input type="checkbox" name="to_list" /> Add ingredients to the grocery list
      </label>
      <Submit>Save meal</Submit>
    </form>
  );
}
