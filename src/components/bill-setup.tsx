"use client";

import { saveSetupBills } from "@/app/setup/actions";

const COMMON = ["Rent", "Mortgage", "Electric", "Water", "Phone", "Internet", "Car", "Insurance", "Subscriptions"];

export function BillSetup() {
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
          <label className="field"><span>Bill</span><input name="bill_name" placeholder={COMMON[slot] ?? "Bill"} aria-label={`Bill ${slot + 1} name`} /></label>
          <label className="field"><span>Amount</span><input name="bill_amount" inputMode="decimal" aria-label={`Bill ${slot + 1} amount`} /></label>
          <label className="field"><span>Next due</span><input name="bill_due" type="date" aria-label={`Bill ${slot + 1} due`} /></label>
          <label className="field"><span>Repeat</span>
            <select name="bill_repeat" aria-label={`Bill ${slot + 1} repeat`} defaultValue="monthly">
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>
          <label className="row"><input type="checkbox" name="bill_autopay" value={String(slot)} /> Autopay</label>
        </fieldset>
      ))}
      <button className="primary" type="submit">Save bills</button>
    </form>
  );
}
