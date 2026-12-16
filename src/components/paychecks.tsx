"use client";

import { deletePaycheck } from "@/app/setup/actions";
import { receivePaycheck, saveFuturePaycheck, savePayOccurrence, skipPaycheck } from "@/app/money/actions";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";
import type { UpcomingPay } from "@/lib/forecast";
import { weekdayDate } from "@/lib/format";
import { formatCents } from "@/lib/format";

export function PaycheckList({
  items,
  deposits,
  today,
  members,
}: {
  items: UpcomingPay[];
  deposits: { id: string; date: string; amountCents: number; name: string }[];
  today: string;
  members: { id: string; display_name: string }[];
}) {
  return (
    <div id="paychecks">
      <div className="pair">
        <button className="primary" type="button" popoverTarget="future-pay">+ One-time pay</button>
        <a className="ghost tap" href="/setup?step=pay&return=money">Recurring pay</a>
      </div>
      <p className="group-label">Paychecks</p>
      {items.length === 0 && deposits.length === 0 ? <p className="meta">No paychecks in the next eight weeks.</p> : (
        <div className="group">
          {items.map((item) => (
            <details key={`${item.incomeSourceId}-${item.date}`} className="editor">
              <summary>
                <span className="group-row">
                  <div>
                    <strong>{item.name}</strong>
                    <p className="meta">{weekdayDate(item.date)}{item.oneOff ? " · One time" : ""}{item.who ? ` · ${item.who}` : ""}</p>
                  </div>
                  <span className="trail nums money-in">{formatCents(item.amountCents)}</span>
                </span>
              </summary>
              <div className="group-pad">
                <form action={savePayOccurrence}>
                  <input type="hidden" name="paycheck_id" value={item.id ?? ""} />
                  <input type="hidden" name="income_source_id" value={item.incomeSourceId} />
                  <input type="hidden" name="original_date" value={item.date} />
                  <MoneyField name="amount" label={`${item.name} amount`} defaultValue={(item.amountCents / 100).toFixed(2)} required />
                  <DateField name="date" label={`${item.name} date`} defaultValue={item.date} today={today} required />
                  {item.oneOff ? <input type="hidden" name="scope" value="one"/> : <ChoiceField name="scope" label={`${item.name} scope`} defaultValue="one" options={[{ value: "one", label: "This one" }, { value: "future", label: "All future" }]} />}
                  <button className="primary" type="submit">Save {item.name}</button>
                </form>
                <form action={skipPaycheck}>
                  <input type="hidden" name="paycheck_id" value={item.id ?? ""} />
                  <input type="hidden" name="income_source_id" value={item.incomeSourceId} />
                  <input type="hidden" name="date" value={item.date} />
                  <input type="hidden" name="amount" value={(item.amountCents / 100).toFixed(2)} />
                  <button className="chip" type="submit">Skip {item.name}</button>
                </form>
                <form action={receivePaycheck}>
                  <input type="hidden" name="paycheck_id" value={item.id ?? ""} />
                  <input type="hidden" name="income_source_id" value={item.incomeSourceId} />
                  <input type="hidden" name="date" value={item.date} />
                  <input type="hidden" name="amount" value={(item.amountCents / 100).toFixed(2)} />
                  <button className="primary" type="submit">Mark {item.name} received</button>
                </form>
                <form action={deletePaycheck}>
                  <input type="hidden" name="paycheck_id" value={item.id ?? ""} />
                  <input type="hidden" name="income_source_id" value={item.incomeSourceId} />
                  <button className="chip rose" type="submit">Delete {item.name}</button>
                </form>
              </div>
            </details>
          ))}
          {deposits.map((deposit) => (
            <div key={deposit.id} className="group-row">
              <div>
                <strong>{deposit.name}</strong>
                <p className="meta">{weekdayDate(deposit.date)} · In the register</p>
              </div>
              <span className="trail nums money-in">{formatCents(deposit.amountCents)}</span>
            </div>
          ))}
        </div>
      )}

      <div id="future-pay" popover="auto" className="sheet">
        <p className="eyebrow">One-time paycheck</p><p className="meta">Today or earlier goes straight into checking. Future pay waits for your confirmation.</p>
        <form action={saveFuturePaycheck}>
          <label className="field"><span>Name</span><input name="name" required placeholder="Bonus" aria-label="Future paycheck name" /></label>
          <MoneyField name="amount" label="Future paycheck amount" required />
          <DateField name="date" label="Future paycheck date" defaultValue={today} today={today} required />
          <ChoiceField name="person" label="Future paycheck person" defaultValue="" options={[{ value: "", label: "Household" }, ...members.map((member) => ({ value: member.id, label: member.display_name }))]} />
          <button className="primary" type="submit">Save paycheck</button>
        </form>
      </div>
    </div>
  );
}
