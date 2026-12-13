import Link from "next/link";
import { payBill } from "@/app/actions";
import { receivePaycheck, saveOpening } from "@/app/money/actions";
import { deleteBill, deletePaycheck, saveBillDetails, savePaycheckDetails } from "@/app/setup/actions";
import { Empty } from "@/components/bits";
import { Checkbook, PaidToggle, type BookEntry } from "@/components/checkbook";
import { loadDomain } from "@/lib/domain";
import { formatCents, friendlyDate, friendlyPayday, weekdayDate } from "@/lib/format";
import { registerBalances } from "@/lib/register";
import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function MoneyPage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const supabase = await createClient();
  const checking = domain.accounts.find((account) => account.kind === "checking") ?? null;
  const { data: account } = checking
    ? await supabase.from("accounts").select("id, balance_cents, balance_as_of").eq("id", checking.id).single()
    : { data: null };
  const { data: rows } = checking
    ? await supabase
        .from("transactions")
        .select("id, occurred_on, created_at, amount_cents, payee, note, cleared, bill_payment_id, paycheck_id, member_id, budget_categories(name)")
        .eq("account_id", checking.id)
        .order("occurred_on", { ascending: false })
    : { data: [] };
  const nextPay = domain.cash.nextPayDate;
  const unpaidBeforePayday = domain.payments
    .filter((payment) => payment.status !== "paid" && nextPay && payment.due_date < nextPay)
    .reduce((total, payment) => total + Number(payment.amount_cents), 0);
  const balances = registerBalances({
    openingCents: Number(account?.balance_cents ?? 0),
    asOf: domain.today,
    nextPayDate: nextPay,
    unpaidBeforePaydayCents: unpaidBeforePayday,
    entries: (rows ?? []).map((row) => ({
      id: row.id as string,
      date: row.occurred_on as string,
      amountCents: Number(row.amount_cents),
      cleared: Boolean(row.cleared),
      order: row.created_at as string,
    })),
  });
  const book: BookEntry[] = (rows ?? []).map((row) => {
    const category = row.budget_categories as { name: string } | { name: string }[] | null;
    const name = Array.isArray(category) ? category[0]?.name : category?.name;
    return {
      id: row.id as string,
      date: row.occurred_on as string,
      amountCents: Number(row.amount_cents),
      payee: (row.payee as string | null) || "Entry",
      note: (row.note as string | null) ?? "",
      cleared: Boolean(row.cleared),
      category: name ?? "",
      memberId: (row.member_id as string | null) ?? "",
      link: row.bill_payment_id ? "Bill" : row.paycheck_id ? "Paycheck" : "",
      runningCents: balances.runningById.get(row.id as string) ?? 0,
      createdAt: row.created_at as string,
    };
  });
  book.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const gap = domain.cash.nextPeriod?.gapCents ?? 0;
  const others = domain.accounts.filter((item) => item.kind !== "checking");
  return (
    <>
      <h1>Money</h1>
      <nav className="views" aria-label="Money sections">
        <a href="#register" aria-current="true">Register</a>
        <a href="#bills">Bills</a>
        <a href="#paychecks">Paychecks</a>
      </nav>
      {account ? (
        <article className="card hero">
          <p className="eyebrow">Checking</p>
          <p className="hero-num nums" data-testid="balance-current">{formatCents(balances.currentCents)}</p>
          <p className="meta nums" data-testid="balance-projected">Projected {formatCents(balances.projectedCents)} after unpaid bills before payday</p>
          <p className="meta nums" data-testid="balance-cleared">Cleared {formatCents(balances.clearedCents)}</p>
        </article>
      ) : (
        <article className="card">
          <p className="eyebrow">Checking</p>
          <h2>Add a starting balance</h2>
          <form action={saveOpening}>
            <label className="field"><span>Starting balance</span><input name="amount" inputMode="decimal" required aria-label="Starting balance" placeholder="1000" /></label>
            <label className="field"><span>As of</span><input name="date" type="date" required defaultValue={domain.today} aria-label="Starting balance date" /></label>
            <button className="primary" type="submit">Save checking</button>
          </form>
        </article>
      )}
      <Checkbook entries={book} today={domain.today} members={ctx.members.map((member) => ({ id: member.id, display_name: member.display_name }))} />
      {domain.paychecks.length === 0 ? (
        <Empty title="Add a paycheck and your bills, and this page will show what's left." action={<Link className="primary tap" href="/setup?step=pay">Add your paycheck</Link>} />
      ) : (
        <article className="card">
          <p className="eyebrow">Left until payday</p>
          <p className="hero-num nums" data-testid="left-to-spend">{formatCents(domain.cash.leftToSpendCents)}</p>
          <p className="meta nums">{domain.cash.perDayCents != null ? `${formatCents(domain.cash.perDayCents)} a day` : "Add a paycheck to project"}</p>
          <p className="meta">{friendlyPayday(domain.cash.nextPayDate)}</p>
        </article>
      )}
      {domain.paychecks.length > 0 && domain.cash.nextPeriod ? (
        <article className="card" data-testid="next-period">
          <p className="eyebrow">Next period</p>
          <p className={`hero-num nums ${domain.cash.nextPeriod.shortfall ? "rose" : ""}`} data-testid="shortfall">{formatCents(gap, { dropZeroCents: true })}</p>
          {domain.cash.nextPeriod.shortfall ? <p className="meta">Shortfall. Projected bills are more than the paycheck.</p> : <p className="ok">The next paycheck covers the bills.</p>}
        </article>
      ) : null}
      <p className="group-label" id="paychecks">Paychecks</p>
      {domain.paychecks.length === 0 ? <p className="meta">No paychecks yet.</p> : (
        <div className="group">
          {domain.paychecks.filter((paycheck) => paycheck.status === "expected").filter((paycheck, index, all) => all.findIndex((item) => item.name === paycheck.name) === index).map((paycheck) => (
            <div key={paycheck.id}>
              <details className="editor">
                <summary>
                  <span className="group-row">
                    <div>
                      <strong>{paycheck.name}</strong>
                      <p className="meta">{weekdayDate(paycheck.expected_date)}</p>
                    </div>
                    <span className="trail nums">{formatCents(paycheck.expected_cents)}</span>
                  </span>
                </summary>
                <div className="group-pad">
                  <p className="eyebrow">Paycheck</p>
                  <form action={receivePaycheck}>
                    <input type="hidden" name="paycheck_id" value={paycheck.id} />
                    <button className="primary" type="submit">Mark {paycheck.name} received</button>
                  </form>
                  <form action={savePaycheckDetails}>
                    <input type="hidden" name="paycheck_id" value={paycheck.id} />
                    <label className="field"><span>Amount</span><input name="amount" inputMode="decimal" defaultValue={(paycheck.expected_cents / 100).toFixed(2)} aria-label={`${paycheck.name} amount`} required /></label>
                    <label className="field"><span>Date</span><input name="date" type="date" defaultValue={paycheck.expected_date} aria-label={`${paycheck.name} date`} required /></label>
                    <button className="primary" type="submit">Save {paycheck.name}</button>
                  </form>
                  <form action={deletePaycheck}>
                    <input type="hidden" name="paycheck_id" value={paycheck.id} />
                    <button className="chip rose" type="submit">Delete {paycheck.name}</button>
                  </form>
                </div>
              </details>
            </div>
          ))}
        </div>
      )}
      <p className="group-label" id="bills">Bills</p>
      {domain.payments.length === 0 ? <Empty title="No bills yet. Add one from the plus button." /> : (
        <div className="group">
          {domain.payments.map((payment) => (
            <div key={payment.id} className="group-row">
              {payment.status === "unpaid" ? (
                <form action={payBill}>
                  <input type="hidden" name="payment" value={payment.id} />
                  <button className="check" type="submit" aria-label={`Mark ${payment.name} paid`} />
                </form>
              ) : <PaidToggle id={payment.id} name={payment.name} />}
              <details className="editor">
                <summary>
                  <strong>{payment.name}</strong>
                  <p className="meta">{friendlyDate(payment.due_date, domain.today)}{payment.status === "paid" ? " · Paid" : ""}</p>
                </summary>
                <form action={saveBillDetails}>
                  <input type="hidden" name="bill_id" value={payment.bill_id} />
                  <label className="field"><span>Name</span><input name="name" defaultValue={payment.name} aria-label={`Edit ${payment.name}`} required /></label>
                  <label className="field"><span>Amount</span><input name="amount" inputMode="decimal" defaultValue={(Number(payment.amount_cents) / 100).toFixed(2)} aria-label={`${payment.name} amount`} required /></label>
                  <label className="field"><span>Due</span><input name="due" type="date" defaultValue={payment.due_date} aria-label={`${payment.name} due`} required /></label>
                  <label className="row"><input type="checkbox" name="autopay" /> Autopay</label>
                  <button className="primary" type="submit">Save {payment.name}</button>
                </form>
                <form action={deleteBill}>
                  <input type="hidden" name="bill_id" value={payment.bill_id} />
                  <button className="chip rose" type="submit">Delete {payment.name}</button>
                </form>
              </details>
              <span className="trail nums">{formatCents(Number(payment.amount_cents))}</span>
            </div>
          ))}
        </div>
      )}
      {others.length > 0 ? (
        <>
          <p className="group-label">Other accounts</p>
          <div className="group">
            {others.map((item) => (
              <div key={item.id} className="group-row">
                <div><strong>{item.name}</strong></div>
                <span className="trail nums">{formatCents(Number(item.balance_cents))}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
      <p className="group-label">Goals</p>
      {domain.goals.length === 0 ? <Empty title="A money goal will show its progress here." /> : (
        <div className="group">
          {domain.goals.map((goal) => {
            const target = Number(goal.target_cents ?? 0);
            const current = Number(goal.current_cents ?? 0);
            const width = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
            return (
              <div key={goal.id} className="group-pad">
                <div className="group-row">
                  <div><strong>{goal.title}</strong></div>
                  <span className="trail nums">{formatCents(current)}</span>
                </div>
                <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-label={`${goal.title} progress`}><span style={{ width: `${width}%` }} /></div>
                <p className="meta nums group-pad">{formatCents(current)} of {formatCents(target)}</p>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
