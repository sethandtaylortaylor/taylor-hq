"use client";

import { useEffect, useRef, useState } from "react";
import { deleteBill } from "@/app/setup/actions";
import { addBill, saveBillEdit } from "@/app/money/actions";
import { Empty } from "@/components/bits";
import { PaidToggle } from "@/components/checkbook";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";
import { payBill } from "@/app/actions";
import { friendlyDate, formatCents } from "@/lib/format";

const COMMON = ["Rent", "Mortgage", "Electric", "Water", "Phone", "Internet", "Car", "Insurance", "Subscriptions"];
const REPEATS = [
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
  { value: "once", label: "One time" },
];

export type BillItem = {
  paymentId: string;
  billId: string;
  name: string;
  amountCents: number;
  dueDate: string;
  status: string;
  autopay: boolean;
  repeat: string;
  notes: string;
};

export function BillsSection({ bills, today }: { bills: BillItem[]; today: string }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<BillItem | null>(null);
  const [token, setToken] = useState(0);

  function open(bill: BillItem | null) {
    setEditing(bill);
    setToken((current) => current + 1);
  }

  useEffect(() => {
    if (token === 0) return;
    try {
      sheet.current?.showPopover();
    } catch {
      // The sheet is already open.
    }
  }, [token]);

  return (
    <section id="bills">
      <p className="group-label">Bills</p>
      <p><button className="primary" type="button" onClick={() => open(null)}>+ Add bill</button></p>
      {bills.length === 0 ? (
        <Empty title="No bills yet." />
      ) : (
        <div className="group">
          {bills.map((bill) => (
            <div key={bill.paymentId} className="group-row">
              {bill.status === "unpaid" ? (
                <form action={payBill}>
                  <input type="hidden" name="payment" value={bill.paymentId} />
                  <button className="check" type="submit" aria-label={`Mark ${bill.name} paid`} />
                </form>
              ) : <PaidToggle id={bill.paymentId} name={bill.name} />}
              <button className="row-open" type="button" onClick={() => open(bill)}>
                <strong>{bill.name}</strong>
                <span className="meta">{friendlyDate(bill.dueDate, today)}{bill.status === "paid" ? " · Paid" : ""}</span>
              </button>
              <span className="trail nums">{formatCents(bill.amountCents)}</span>
            </div>
          ))}
        </div>
      )}
      <div id="bill-sheet" ref={sheet} popover="auto" className="sheet">
        <BillForm key={`${token}:${editing?.paymentId ?? "new"}`} bill={editing} today={today} />
      </div>
    </section>
  );
}

function BillForm({ bill, today }: { bill: BillItem | null; today: string }) {
  const [name, setName] = useState(bill?.name ?? "");
  const [armed, setArmed] = useState(false);
  return (
    <>
      <p className="eyebrow">{bill ? "Bill" : "New bill"}</p>
      <div className="chip-row">
        {COMMON.map((chip) => (
          <button key={chip} className={name === chip ? "chip on" : "chip"} type="button" onClick={() => setName(chip)}>{chip}</button>
        ))}
      </div>
      <form action={async data=>{
        if(bill) await saveBillEdit(data); else await addBill(data);
        document.getElementById("bill-sheet")?.hidePopover();
      }}>
        {bill ? <input type="hidden" name="bill_id" value={bill.billId} /> : null}
        {bill ? <input type="hidden" name="payment_id" value={bill.paymentId} /> : null}
        <label className="field">
          <span>Name</span>
          <input name="name" required value={name} onChange={(event) => setName(event.target.value)} aria-label={bill ? `Edit ${bill.name}` : "Bill name"} placeholder="Bill name" />
        </label>
        <MoneyField name="amount" label={bill ? `${bill.name} amount` : "Bill amount"} defaultValue={bill ? (bill.amountCents / 100).toFixed(2) : ""} required />
        <DateField name="due" label={bill ? `${bill.name} due` : "Next due"} defaultValue={bill?.dueDate ?? today} today={today} required />
        <ChoiceField name="repeat" label="Repeat" defaultValue={bill?.repeat ?? "monthly"} options={REPEATS} />
        <label className="row"><input type="checkbox" name="autopay" defaultChecked={bill?.autopay ?? false} /> Autopay</label>
        <label className="field"><span>Note</span><textarea name="note" defaultValue={bill?.notes ?? ""} aria-label="Bill note" /></label>
        {bill ? <ChoiceField name="scope" label={`${bill.name} scope`} defaultValue="one" options={[{ value: "one", label: "This one" }, { value: "future", label: "All future" }]} /> : null}
        <button className="primary" type="submit">{bill ? `Save ${bill.name}` : "Save bill"}</button>
      </form>
      {bill ? (
        armed ? (
          <form action={deleteBill}>
            <input type="hidden" name="bill_id" value={bill.billId} />
            <button className="chip rose" type="submit">Confirm</button>
          </form>
        ) : (
          <button className="chip rose" type="button" onClick={() => setArmed(true)}>Delete {bill.name}</button>
        )
      ) : null}
    </>
  );
}
