"use client";

import { saveSetupBills } from "@/app/setup/actions";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";

const COMMON = ["Rent", "Mortgage", "Electric", "Water", "Phone", "Internet", "Car", "Insurance", "Subscriptions"];

export function BillSetup({ today }: { today: string }) {
  function fill(name: string) {
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[name="bill_name"]')];
    const empty = inputs.find((input) => !input.value.trim());
    if (empty) empty.value = name;
  }

  return (
    <form action={saveSetupBills}>
      <p className="meta">Tap a common bill, then add the amount and the next due date.</p>
      <div className="chip-row">
        {COMMON.map((name) => (
          <button key={name} className="chip" type="button" onClick={() => fill(name)}>{name}</button>
        ))}
      </div>
      {[0, 1, 2, 3].map((slot) => (
        <fieldset key={slot} className="card">
          <label className="field"><span>Bill</span><input name="bill_name" placeholder="Bill name" aria-label={`Bill ${slot + 1} name`} /></label>
          <MoneyField name="bill_amount" label={`Bill ${slot + 1} amount`} />
          <DateField name="bill_due" label={`Bill ${slot + 1} due`} today={today} />
          <ChoiceField name="bill_repeat" label={`Bill ${slot + 1} repeat`} defaultValue="monthly" options={[{ value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} />
          <label className="row"><input type="checkbox" name="bill_autopay" value={String(slot)} /> Autopay</label>
        </fieldset>
      ))}
      <button className="primary" type="submit">Save bills</button>
    </form>
  );
}
