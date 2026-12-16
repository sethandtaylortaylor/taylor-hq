"use client";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveEntry } from "@/app/money/actions";
import { DateField, MoneyField } from "./fields";
import { merchantKey, type Merchant } from "@/lib/merchants";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

const presets = [
  "Shopping",
  "Groceries",
  "Gas",
  "Dining",
  "Kids",
  "Rent",
  "Utilities",
  "Health",
  "Travel",
  "Giving",
  "Other",
];
export function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className="primary" disabled={pending} type="submit">
      {pending ? "Saving…" : children}
    </button>
  );
}
export type People = { id: string; display_name: string }[];
export function Person({
  members,
  value = "",
  name = "person",
}: {
  members: People;
  value?: string;
  name?: string;
}) {
  return (
    <label className="field">
      <span>For</span>
      <select name={name} defaultValue={value}>
        <option value="">Household</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.display_name}
          </option>
        ))}
      </select>
    </label>
  );
}
type Entry = {
  id: string;
  amount: string;
  payee: string;
  category: string;
  date: string;
  memberId: string;
  note: string;
  link: string;
};
export function EntryForm({
  direction,
  today,
  members,
  entry,
  close,
}: {
  direction: "payment" | "deposit";
  today: string;
  members: People;
  entry?: Entry;
  close: () => void;
}) {
  const payment = direction === "payment";
  const [history, setHistory] = useState<Merchant[]>([]);
  const [merchant, setMerchant] = useState(entry?.payee ?? "");
  const [category, setCategory] = useState(entry?.category ?? "");
  const [chosen, choose] = useState(!!entry?.id);
  const [show, setShow] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!payment) return;
    const controller = new AbortController();
    fetch("/api/merchants", { cache: "no-store", signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setHistory)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [payment]);
  const key = merchantKey(merchant);
  const match = history.find((m) => merchantKey(m.name) === key);
  const selected = chosen ? category : (match?.category ?? category);
  const choices = [
    ...new Set([...presets, ...history.map((m) => m.category), ...(entry?.category ? [entry.category] : [])]),
  ];
  const suggestions = history.filter((m) => merchantKey(m.name).includes(key)).slice(0, 5);
  return (
    <form
      className="entry-form"
      action={async (data) => {
        await saveEntry(data);
        close();
      }}
    >
      <input type="hidden" name="id" value={entry?.id ?? ""} />
      <input type="hidden" name="direction" value={direction} />
      <MoneyField name="amount" label="Amount" defaultValue={entry?.amount} required big />
      <label className="field">
        <span>{payment ? "Merchant" : "Description"}</span>
        <input
          name="payee"
          required
          maxLength={80}
          autoComplete="off"
          placeholder={payment ? "Search or enter merchant" : "Source of deposit"}
          value={merchant}
          onFocus={() => setShow(true)}
          onChange={(e) => {
            setMerchant(e.target.value);
            setShow(true);
            if (!entry?.id) {
              choose(false);
              setCategory("");
            }
          }}
        />
      </label>
      {payment && show && suggestions.length > 0 && (
        <div className="suggestions" aria-label="Recent merchants">
          {suggestions.map((m) => (
            <button
              type="button"
              key={m.name}
              onClick={() => {
                setMerchant(m.name);
                setCategory(m.category);
                choose(true);
                setShow(false);
              }}
            >
              <strong>{m.name}</strong>
              <span>{m.category}</span>
            </button>
          ))}
        </div>
      )}
      {error && <p className="meta">Merchant history unavailable. Choose a category below.</p>}
      <label className="field">
        <span>Category</span>
        <select
          name="category"
          value={selected}
          onFocus={() => setShow(false)}
          onChange={(e) => {
            setCategory(e.target.value);
            choose(true);
          }}
        >
          <option value="">Uncategorized</option>
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
          <option value="custom">New category…</option>
        </select>
      </label>
      {selected === "custom" && (
        <label className="field">
          <span>New category</span>
          <input name="custom_category" required maxLength={40} />
        </label>
      )}
      <div className="form-pair">
        <DateField
          name="date"
          label="Entry date"
          defaultValue={entry?.date ?? today}
          today={today}
          required
        />
        <Person members={members} value={entry?.memberId} />
      </div>
      <label className="field">
        <span>Note</span>
        <input name="note" defaultValue={entry?.note} placeholder="Optional" maxLength={500} />
      </label>
      {entry?.link && (
        <p className="meta">
          This changes the register only. The original {entry.link.toLowerCase()} stays the same.
        </p>
      )}
      <Submit>
        {payment ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
        {entry?.id ? "Save entry" : payment ? "Save payment" : "Save deposit"}
      </Submit>
    </form>
  );
}
