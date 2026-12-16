"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { deleteEntry, toggleCleared, unpayBill } from "@/app/money/actions";
import { EntryForm } from "./entry-form";
import { SwipeRow } from "@/components/swipe-row";
import { monthMovement } from "@/lib/forecast";
import { formatCents, friendlyDate } from "@/lib/format";

export type BookEntry = {
  id: string;
  date: string;
  amountCents: number;
  payee: string;
  note: string;
  cleared: boolean;
  category: string;
  memberId: string;
  link: "" | "Bill" | "Paycheck";
  runningCents: number;
  createdAt: string;
};

type Draft = {
  id: string;
  direction: "deposit" | "payment";
  amount: string;
  payee: string;
  date: string;
  category: string;
  custom: string;
  note: string;
  memberId: string;
  link: string;
};

export function Checkbook({
  entries,
  today,
  members,
}: {
  entries: BookEntry[];
  today: string;
  members: { id: string; display_name: string }[];
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [clearedOnly, setClearedOnly] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sheetToken, setSheetToken] = useState(0);
  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () => entries.filter((entry) => (!clearedOnly || entry.cleared) && (!needle || `${entry.payee} ${entry.note} ${entry.category} ${entry.link}`.toLowerCase().includes(needle))),
    [entries, needle, clearedOnly],
  );
  const months = useMemo(() => {
    const groups = new Map<string, BookEntry[]>();
    for (const entry of visible) {
      const key = entry.date.slice(0, 7);
      groups.set(key, [...(groups.get(key) ?? []), entry]);
    }
    return [...groups.entries()];
  }, [visible]);

  function open(next: Draft) {
    setDraft(next);
    setSheetToken((token) => token + 1);
  }

  useEffect(() => {
    if (sheetToken === 0) return;
    try {
      sheet.current?.showPopover();
    } catch {
      // The sheet is already open.
    }
  }, [sheetToken]);

  function blank(direction: "deposit" | "payment"): Draft {
    return { id: "", direction, amount: "", payee: "", date: today, category: "", custom: "", note: "", memberId: "", link: "" };
  }

  return (
    <section id="register" data-testid="register">
      <div className="pair">
        <button className="primary" type="button" onClick={() => open(blank("deposit"))}><ArrowUpRight size={18} aria-hidden /> Deposit</button>
        <button className="ghost" type="button" onClick={() => open(blank("payment"))}><ArrowDownLeft size={18} aria-hidden /> Payment</button>
      </div>
      <button className={clearedOnly ? "chip on" : "chip"} type="button" aria-pressed={clearedOnly} onClick={() => setClearedOnly((value) => !value)}>Cleared only</button>
      <label className="field field-tight">
        <span className="sr-only">Search</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Payee or category" aria-label="Search the register" />
      </label>
      {months.length === 0 ? <p className="meta">No entries yet. A deposit or a payment will show up here.</p> : months.map(([month, rows]) => {
        const movement = monthMovement(rows.map((entry) => entry.amountCents));
        const label = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
        return (
          <section key={month}>
            <p className="group-label month-head" data-testid="month-totals"><span>{label}</span><span className="nums">In {formatCents(movement.inCents)} · Out {formatCents(movement.outCents)}</span></p>
            <div className="group">
              {rows.map((entry) => (
                <SwipeRow
                  key={entry.id}
                  title={entry.payee}
                  onEdit={() => open({
                    id: entry.id,
                    direction: entry.amountCents < 0 ? "payment" : "deposit",
                    amount: (Math.abs(entry.amountCents) / 100).toFixed(2),
                    payee: entry.payee,
                    date: entry.date,
                    category:entry.category, custom:"",
                    note: entry.note,
                    memberId: entry.memberId,
                    link: entry.link,
                  })}
                  leading={
                    <form action={toggleCleared}>
                      <input type="hidden" name="id" value={entry.id} />
                      <input type="hidden" name="cleared" value={entry.cleared ? "0" : "1"} />
                      <button className={entry.cleared ? "check on" : "check"} type="submit" aria-label={entry.cleared ? `Uncleared ${entry.payee}` : `Clear ${entry.payee}`} aria-pressed={entry.cleared} />
                    </form>
                  }
                  detail={
                    <>
                      {friendlyDate(entry.date, today)}
                      {entry.category ? <span className="tag">{entry.category}</span> : null}
                      {entry.link ? <span className="tag">{entry.link}</span> : null}
                    </>
                  }
                  trail={
                    <span className="stack">
                      <span className={entry.amountCents > 0 ? "money-in" : undefined}>{formatCents(entry.amountCents)}</span>
                      <span className="meta">{formatCents(entry.runningCents)}</span>
                    </span>
                  }
                  actions={
                    <form action={deleteEntry}>
                      <input type="hidden" name="id" value={entry.id} />
                      <button className="swipe-delete" type="submit">Confirm</button>
                    </form>
                  }
                />
              ))}
            </div>
          </section>
        );
      })}
      <div ref={sheet} popover="auto" className="sheet" onToggle={e=>{if(e.newState==="closed")setDraft(null)}}>
        {draft ? (
          <>
            <p className="eyebrow">{draft.id ? "Edit" : draft.direction === "deposit" ? "Deposit" : "Payment"}</p>
            <EntryForm key={sheetToken} entry={draft} direction={draft.direction} today={today} members={members}
              close={()=>{sheet.current?.hidePopover();setDraft(null)}}/>
          </>
        ) : null}
      </div>
    </section>
  );
}

export function PaidToggle({ id, name }: { id: string; name: string }) {
  const [armed, setArmed] = useState(false);
  if (!armed) {
    return <button className="check on" type="button" aria-label={`Mark ${name} unpaid`} onClick={() => setArmed(true)} />;
  }
  return (
    <form action={unpayBill}>
      <input type="hidden" name="payment" value={id} />
      <button className="chip rose" type="submit">Remove {name}</button>
    </form>
  );
}
