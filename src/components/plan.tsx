"use client";
import { useState } from "react";
import {
  ArrowLeftRight,
  Plus,
  ChevronDown,
  ShoppingBasket,
  House,
  CarFront,
  Utensils,
  Heart,
  Wallet,
  Tag,
  X,
} from "lucide-react";
import { formatCents as money } from "@/lib/format";
import { type Movement, type monthPlan } from "@/lib/planning";
import { setMonthlyLimit, moveAllocation, assignPurchase, copyLimits } from "@/app/money/actions";
import { MoneyField } from "./fields";
import { Submit } from "./entry-form";
import Link from "next/link";

function symbol(name: string) {
  if (/grocer|shop/i.test(name)) return ShoppingBasket;
  if (/rent|house|utilities|home|mortgage/i.test(name)) return House;
  if (/gas|car|fuel/i.test(name)) return CarFront;
  if (/dining|food/i.test(name)) return Utensils;
  if (/kids|giving|health/i.test(name)) return Heart;
  return Wallet;
}
const colors = ["#688bdd", "#38a38c", "#dd9957", "#a28ad5", "#d87990", "#519eb6"];
export function Plan({
  data,
  start,
  categories,
  expenses,
  editable,
  previous,
}: {
  data: ReturnType<typeof monthPlan>;
  start: string;
  categories: { id: string; name: string }[];
  expenses: Movement[];
  editable: boolean;
  previous: number;
}) {
  const [mode, setMode] = useState<"Left" | "Planned" | "Spent">("Left");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { rows, expected, received, unassigned, planned, spent, over, unplanned } = data;
  const income = received + expected;
  const spare = rows.filter((r) => r.planned > r.spent);
  const source = spare.find((r) => r.id === from);
  const destination = rows.find((r) => r.id === to);
  const cover =
    destination && source
      ? Math.min(source.planned - source.spent, destination.spent - destination.planned)
      : 0;
  const canMove = spare.length > 0 && rows.length > 1;
  function move(target = "") {
    const first = spare.find((r) => r.id !== target);
    if (!first) return;
    setFrom(first.id);
    setTo(target || rows.find((r) => r.id !== first.id)!.id);
  }
  const label =
    !income && !planned && !spent
      ? "Start your plan"
      : unassigned < 0
        ? "Over plan"
        : unassigned > 0
          ? "Left to assign"
          : "Fully assigned";
  const period = <input type="hidden" name="month" value={start} />;
  const add = (
    <button popoverTarget="plan-add">
      <Plus size={17} />
      Category
    </button>
  );
  const opts = rows.map((r) => (
    <option value={r.id} key={r.id}>
      {r.name}
    </option>
  ));
  return (
    <section className="plan">
      <article className="ledger">
        <div className="ledger-title">
          <span>{label}</span>
          <span>{expected ? "Includes expected pay" : "Posted income"}</span>
        </div>
        <strong className="ledger-total nums">{money(Math.abs(unassigned))}</strong>
        <div className="distribution" aria-hidden>
          {rows.map((r, i) => (
            <i key={r.id} style={{ flexGrow: r.planned, background: colors[i % colors.length] }} />
          ))}
          <i style={{ flexGrow: over + unplanned, background: "#fc9b9b" }} />
          <i style={{ flexGrow: Math.max(unassigned, 0) }} />
        </div>
        <div className="ledger-stats">
          {[
            ["Income", income],
            ["Planned", planned],
            ["Spent", spent],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <b className="nums">{money(Number(v))}</b>
            </div>
          ))}
        </div>
        <details>
          <summary>
            How this adds up <ChevronDown size={15} />
          </summary>
          <p>
            {money(received)} in posted deposits + {money(expected)} in expected paychecks − {money(planned)}{" "}
            assigned − {money(over)} over category limits − {money(unplanned)} spent outside categories with
            limits.
          </p>
          <p>
            This monthly plan excludes opening balances. Add limits for upcoming bills. Future income isn’t
            available cash.
          </p>
          <Link href="/money?view=paychecks">Review income →</Link>
        </details>
      </article>
      {editable && (
        <div className="plan-tools">
          {add}
          {canMove ? (
            <button popoverTarget="plan-move" onClick={() => move()}>
              <ArrowLeftRight size={16} />
              Move money
            </button>
          ) : (
            <Link href="/money?view=paychecks">Plan income</Link>
          )}
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="plan-label">
            <h2>Categories</h2>
            <div className="mini-tabs">
              {(["Planned", "Spent", "Left"] as const).map((m) => (
                <button key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="group">
            {rows.map((r, i) => {
              const left = r.planned - r.spent;
              const amount = mode === "Left" ? left : mode === "Spent" ? r.spent : r.planned;
              const Icon = symbol(r.name);
              const color = colors[i % colors.length];
              return (
                <details className="allocation" key={r.id}>
                  <summary>
                    <span className="plan-icon" style={{ background: color + "23" }}>
                      <Icon size={19} />
                    </span>
                    <span>
                      <strong>{r.name}</strong>
                      <span className="spend-line">
                        <i
                          style={{
                            width: Math.min(100, (100 * r.spent) / Math.max(1, r.planned)) + "%",
                            background: left < 0 ? "var(--rose)" : color,
                          }}
                        />
                      </span>
                    </span>
                    <span className={"nums " + (left < 0 ? "rose" : "")}>
                      {money(amount)}
                      {left < 0 && <small>Over limit</small>}
                    </span>
                  </summary>
                  <div className="allocation-body">
                    <p className="meta">
                      {money(r.spent)} spent of {money(r.planned)} planned
                    </p>
                    {left < 0 && canMove && editable && (
                      <button className="ghost" popoverTarget="plan-move" onClick={() => move(r.id)}>
                        Cover {money(-left)} overage
                      </button>
                    )}
                    {expenses
                      .filter((t) => t.category === r.id)
                      .map((t) => (
                        <p className="purchase" key={t.id}>
                          <span>{t.payee}</span>
                          <b>{money(-t.amount)}</b>
                        </p>
                      ))}
                    {editable && (
                      <form action={setMonthlyLimit}>
                        {period}
                        <input type="hidden" name="before" value={r.planned} />
                        <input type="hidden" name="category" value={r.name} />
                        <MoneyField
                          name="amount"
                          label="Planned amount"
                          required
                          defaultValue={(r.planned / 100).toFixed(2)}
                        />
                        <Submit>Update plan</Submit>
                      </form>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </>
      )}
      {!rows.length && (
        <div className="group group-pad">
          <h2>{editable && previous ? "Start with last month" : "No categories yet"}</h2>
          {editable && previous > 0 ? (
            <form action={copyLimits}>
              {period}
              <p className="meta">Reuse {previous} limits. Spending stays in the original month.</p>
              <Submit>Copy last month’s limits</Submit>
            </form>
          ) : (
            <p className="meta">
              {editable
                ? "Start with housing, groceries and transportation. Add a limit for each, then plan what’s left."
                : "No limits were set for this month."}
            </p>
          )}
        </div>
      )}
      {data.outside.length > 0 && (
        <details className="group outside">
          <summary>
            <Tag size={17} />
            Outside the plan · {data.outside.length}
            <b>{money(unplanned)}</b>
          </summary>
          {data.outside.map((t) => (
            <div key={t.id} className="group-pad">
              <div className="purchase">
                <span>
                  {t.payee} · {categories.find((c) => c.id === t.category)?.name || "Uncategorized"}
                </span>
                <b>{money(-t.amount)}</b>
              </div>
              {editable && rows.length > 0 && (
                <form action={assignPurchase}>
                  {period}
                  <input type="hidden" name="transaction" value={t.id} />
                  <select aria-label={"Category for " + t.payee} required name="category" defaultValue="">
                    <option value="">Choose category</option>
                    {opts}
                  </select>
                  <Submit>Assign</Submit>
                </form>
              )}
            </div>
          ))}
        </details>
      )}
      {editable && (
        <>
          <div className="sheet composer" id="plan-add" popover="auto">
            <header className="composer-head">
              <h2>Plan a category</h2>
              <button popoverTarget="plan-add" aria-label="Close">
                <X size={19} />
              </button>
            </header>
            <form action={setMonthlyLimit}>
              {period}
              <label className="field">
                <span>Category</span>
                <input list="plan-names" name="category" placeholder="Groceries" required maxLength={40} />
              </label>
              <datalist id="plan-names">
                {Array.from(
                  new Set([
                    ...categories.map((c) => c.name),
                    "Housing",
                    "Groceries",
                    "Gas",
                    "Utilities",
                    "Shopping",
                    "Dining",
                    "Kids",
                    "Giving",
                    "Savings",
                  ]),
                )
                  .filter((n) => !rows.some((r) => r.name === n))
                  .map((n) => (
                    <option key={n} value={n} />
                  ))}
              </datalist>
              <MoneyField name="amount" label="Planned amount" required />
              <Submit>Save category</Submit>
            </form>
          </div>
          {canMove && (
            <div className="sheet composer" id="plan-move" popover="auto">
              <header className="composer-head">
                <h2>Move money</h2>
                <button popoverTarget="plan-move" aria-label="Close">
                  <X size={19} />
                </button>
              </header>
              <form action={moveAllocation} key={from + to}>
                {period}
                <label className="field">
                  <span>From</span>
                  <select
                    value={from}
                    name="from"
                    onChange={(e) => {
                      const id = e.target.value;
                      setFrom(id);
                      if (id === to) setTo(from);
                    }}
                  >
                    {spare.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {money(r.planned - r.spent)} left
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>To</span>
                  <select value={to} name="to" onChange={(e) => setTo(e.target.value)}>
                    {rows
                      .filter((r) => r.id !== from)
                      .map((r) => (
                        <option value={r.id} key={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </label>
                <MoneyField
                  name="amount"
                  label="Amount to move"
                  defaultValue={cover > 0 ? (cover / 100).toFixed(2) : ""}
                  required
                />
                <input type="hidden" name="beforeFrom" value={source?.planned ?? 0} />
                <input type="hidden" name="beforeTo" value={rows.find((r) => r.id === to)?.planned ?? 0} />
                <p className="meta">Only category limits change. Your checking balance stays the same.</p>
                <Submit>Move money</Submit>
              </form>
            </div>
          )}
        </>
      )}
    </section>
  );
}
