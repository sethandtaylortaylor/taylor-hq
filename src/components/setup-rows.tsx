"use client";
import { useState, useEffect, useRef } from "react";
import { saveSetupChores, saveSetupPay, saveSetupRhythm } from "@/app/setup/actions";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";

// Keep previous fields mounted so each row retains its own dates, choices and people.
export function SetupRow({
  label,
  children,
  latest,
}: {
  label: string;
  children: React.ReactNode;
  latest: boolean;
}) {
  const [title, setTitle] = useState("");
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    if (latest) row.open = true;
    else if (row.querySelector<HTMLInputElement>("input:not([type])")?.value.trim()) row.open = false;
  }, [latest]);
  return (
    <details
      ref={ref}
      open
      className="setup-row card"
      onInput={(e) => {
        const target = e.target as HTMLInputElement;
        if (target.type === "text" && !target.hasAttribute("type") && target.inputMode !== "decimal")
          setTitle(target.value);
      }}
    >
      <summary>
        <span>{label}</span>
        <strong>{title}</strong>
      </summary>
      <fieldset>{children}</fieldset>
    </details>
  );
}
export function validateRows(event: React.FormEvent<HTMLFormElement>) {
  for (const row of event.currentTarget.querySelectorAll<HTMLDetailsElement>("details.setup-row")) {
    const name = row.querySelector<HTMLInputElement>("input:not([type])");
    const amount = row.querySelector<HTMLInputElement>('input[inputmode="decimal"]');
    const date = row.querySelector<HTMLInputElement>('input[type="date"]');
    if (!name || !amount || !date || !(name.value.trim() || amount.value || date.value)) continue;
    const invalid = !name.value.trim()
      ? name
      : !/^\d+(\.\d{1,2})?$/.test(amount.value) || Number(amount.value) <= 0
        ? amount
        : !date.value
          ? date
          : null;
    if (!invalid) continue;
    event.preventDefault();
    row.open = true;
    invalid.focus();
    invalid.setCustomValidity(
      invalid === amount ? "Enter an amount greater than zero." : "Please complete this field.",
    );
    invalid.reportValidity();
    invalid.setCustomValidity("");
    return;
  }
}
export function useRows() {
  const [count, setCount] = useState(1);
  return [count, () => setCount((n) => n + 1)] as const;
}
export function More({ label, add }: { label: string; add: () => void }) {
  return (
    <button
      className="more-row"
      type="button"
      onClick={(e) => {
        const form = e.currentTarget.form;
        add();
        requestAnimationFrame(() =>
          form
            ?.querySelectorAll("details.setup-row")
            .item((form?.querySelectorAll("details.setup-row").length ?? 1) - 1)
            ?.scrollIntoView({ block: "start" }),
        );
      }}
    >
      + Add another {label}
    </button>
  );
}
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
  (day, index) => ({ value: String(index), label: day }),
);

export function PayStep({
  members,
  today,
  standalone = false,
}: {
  standalone?: boolean;
  members: { id: string; display_name: string; role: string }[];
  today: string;
}) {
  const [count, add] = useRows();
  const adults = members.filter((member) => member.role === "adult");
  return (
    <form action={saveSetupPay} onSubmit={validateRows}>
      {standalone ? (
        <input type="hidden" name="standalone" value="yes" />
      ) : (
        <fieldset className="card">
          <p className="eyebrow">Checking</p>
          <MoneyField name="opening" label="Starting balance" placeholder="0.00" />
          <DateField name="opening_on" label="Starting balance date" today={today} />
        </fieldset>
      )}
      {Array.from({ length: count }, (_, i) => ["a", "b"][i] ?? String(i)).map((slot, index) => (
        <SetupRow key={slot} latest={index === count - 1} label={"Paycheck " + (index + 1)}>
          <input type="hidden" name="pay_slot" value={slot} />
          <label className="field">
            <span>Name</span>
            <input
              name={`name_${slot}`}
              placeholder="Paycheck name"
              aria-label={`Paycheck ${index + 1} name`}
            />
          </label>
          <ChoiceField
            name={`earner_${slot}`}
            label={`Paycheck ${index + 1} earner`}
            defaultValue={adults[index]?.id ?? ""}
            options={[
              { value: "", label: "Household" },
              ...adults.map((member) => ({ value: member.id, label: member.display_name })),
            ]}
          />
          <MoneyField name={`amount_${slot}`} label={`Paycheck ${index + 1} amount`} placeholder="0.00" />
          <ChoiceField
            name={`schedule_${slot}`}
            label={`Paycheck ${index + 1} schedule`}
            defaultValue="biweekly"
            options={[
              { value: "once", label: "One time" },
              { value: "weekly", label: "Weekly" },
              { value: "biweekly", label: "Every 2 weeks" },
              { value: "twice", label: "Twice a month" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
          <DateField name={`next_${slot}`} label={`Paycheck ${index + 1} next payday`} today={today} />
        </SetupRow>
      ))}
      <p className="meta">
        One-time pay dated today or earlier is deposited directly. Future pay stays expected until you mark it
        received.
      </p>
      <More label="paycheck" add={add} />
      <button className="primary" type="submit">
        Save paychecks
      </button>
    </form>
  );
}

export function RhythmStep({ members }: { members: { id: string; display_name: string }[] }) {
  const [count, add] = useRows();
  return (
    <form action={saveSetupRhythm}>
      {Array.from({ length: count }, (_, slot) => (
        <SetupRow key={slot} latest={slot === count - 1} label={"Weekly event " + (slot + 1)}>
          <label className="field">
            <span>Event</span>
            <input name="event_title" placeholder="Weekly event" aria-label={`Event ${slot + 1} title`} />
          </label>
          <ChoiceField
            name="event_person"
            label={`Event ${slot + 1} person`}
            defaultValue=""
            options={[
              { value: "", label: "Household" },
              ...members.map((member) => ({ value: member.id, label: member.display_name })),
            ]}
          />
          <ChoiceField
            name="event_day"
            label={`Event ${slot + 1} day`}
            defaultValue={slot === 0 ? "0" : "2"}
            options={DAYS}
          />
          <label className="field">
            <span>Time</span>
            <input
              name="event_time"
              type="time"
              defaultValue={slot === 0 ? "10:00" : "17:30"}
              aria-label={`Event ${slot + 1} time`}
            />
          </label>
          <p className="meta">Repeats every week.</p>
        </SetupRow>
      ))}
      <More label="weekly event" add={add} />
      <button className="primary" type="submit">
        Save the week
      </button>
    </form>
  );
}

export function ChoreStep({
  members,
  today,
}: {
  today: string;
  members: { id: string; display_name: string; role: string }[];
}) {
  const [count, add] = useRows();
  return (
    <form action={saveSetupChores}>
      {Array.from({ length: count }, (_, i) => (
        <SetupRow key={i} latest={i === count - 1} label={"Chore " + (i + 1)}>
          <label className="field">
            <span>Chore {i + 1}</span>
            <input
              name="chore_title"
              placeholder="Chore name"
              aria-label={i ? "Chore " + (i + 1) + " title" : "Chore title"}
            />
          </label>
          <DateField name="chore_due" label="First due" defaultValue={today} today={today} required />
          <p className="meta">Weekly · Assign to one or more people</p>
          <div className="chip-row">
            {members.map((m) => (
              <label key={m.id} className="chip">
                <input type="checkbox" name={"chore_kid_" + i} value={m.id} /> {m.display_name}
              </label>
            ))}
          </div>
        </SetupRow>
      ))}
      <More label="chore" add={add} />
      <button className="primary" type="submit">
        Save {count === 1 ? "chore" : "chores"}
      </button>
    </form>
  );
}
