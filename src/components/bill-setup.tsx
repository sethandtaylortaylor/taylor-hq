"use client";

import { saveSetupBills } from "@/app/setup/actions";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";

import { useState } from "react";
import { More, SetupRow, validateRows } from "./setup-rows";
const COMMON = [
  "Rent",
  "Mortgage",
  "Electric",
  "Water",
  "Phone",
  "Internet",
  "Car",
  "Insurance",
  "Subscriptions",
];

export function BillSetup({ today }: { today: string }) {
  const [names, setNames] = useState([""]);
  function fill(name: string) {
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[name="bill_name"]')];
    const empty = inputs.find((input) => !input.value.trim());
    if (empty) {
      empty.value = name;
      empty.dispatchEvent(new Event("input", { bubbles: true }));
      empty.focus();
    } else {
      setNames([...names, name]);
      requestAnimationFrame(() => {
        const added = [...document.querySelectorAll<HTMLInputElement>('input[name="bill_name"]')].at(-1);
        added?.dispatchEvent(new Event("input", { bubbles: true }));
        added?.closest("details")?.scrollIntoView({ block: "start" });
      });
    }
  }

  return (
    <form action={saveSetupBills} onSubmit={validateRows}>
      <p className="meta">Tap a common bill, then add the amount and the next due date.</p>
      <div className="chip-row">
        {COMMON.map((name) => (
          <button key={name} className="chip" type="button" onClick={() => fill(name)}>
            {name}
          </button>
        ))}
      </div>
      {names.map((value, slot) => (
        <SetupRow key={slot} latest={slot === names.length - 1} label={"Bill " + (slot + 1)}>
          <label className="field">
            <span>Bill</span>
            <input
              name="bill_name"
              defaultValue={value}
              placeholder="Bill name"
              aria-label={`Bill ${slot + 1} name`}
            />
          </label>
          <MoneyField name="bill_amount" label={`Bill ${slot + 1} amount`} />
          <DateField name="bill_due" label={`Bill ${slot + 1} due`} today={today} />
          <ChoiceField
            name="bill_repeat"
            label={`Bill ${slot + 1} repeat`}
            defaultValue="monthly"
            options={[
              { value: "once", label: "Once" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
              { value: "yearly", label: "Yearly" },
            ]}
          />
          <label className="row">
            <input type="checkbox" name="bill_autopay" value={String(slot)} /> Autopay
          </label>
        </SetupRow>
      ))}
      <More label="bill" add={() => setNames([...names, ""])} />
      <button className="primary" type="submit">
        Save bills
      </button>
    </form>
  );
}
