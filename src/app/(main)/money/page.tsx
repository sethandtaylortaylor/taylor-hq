import { Check } from "lucide-react";
import { payBill } from "@/app/actions";
import { Empty } from "@/components/bits";
import { loadDomain } from "@/lib/domain";
import { formatCents, friendlyDate, friendlyPayday } from "@/lib/format";
import { requireContext } from "@/lib/session";

export default async function MoneyPage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const gap = domain.cash.nextPeriod?.gapCents ?? 0;
  return (
    <>
      <h1>Money</h1>
      <article className="card hero">
        <p className="eyebrow">Left until payday</p>
        <p className="hero-num nums" data-testid="left-to-spend">{formatCents(domain.cash.leftToSpendCents)}</p>
        <p className="meta nums">{domain.cash.perDayCents != null ? `${formatCents(domain.cash.perDayCents)} a day` : "Add a paycheck to project"}</p>
        <p className="meta">{friendlyPayday(domain.cash.nextPayDate)}</p>
      </article>
      {domain.cash.nextPeriod ? (
        <article className="card" data-testid="next-period">
          <p className="eyebrow">Next period</p>
          <p className={`hero-num nums ${domain.cash.nextPeriod.shortfall ? "rose" : ""}`} data-testid="shortfall">{formatCents(gap, { dropZeroCents: true })}</p>
          {domain.cash.nextPeriod.shortfall ? <p className="meta">Shortfall. Projected bills are more than the paycheck.</p> : <p className="ok">The next paycheck covers the bills.</p>}
        </article>
      ) : <Empty title="Add an expected paycheck to see the next period." />}
      <p className="group-label">Bills</p>
      {domain.payments.length === 0 ? <Empty title="No bills yet. Add one from the plus button." /> : (
        <div className="group">
          {domain.payments.map((payment) => (
            <div key={payment.id} className="group-row">
              {payment.status === "unpaid" ? (
                <form action={payBill}>
                  <input type="hidden" name="payment" value={payment.id} />
                  <button className="check" type="submit" aria-label={`Mark ${payment.name} paid`} />
                </form>
              ) : <span className="check on" aria-hidden><Check size={16} strokeWidth={1.75} /></span>}
              <div>
                <strong>{payment.name}</strong>
                <p className="meta">{friendlyDate(payment.due_date, domain.today)}{payment.status === "paid" ? " · Paid" : ""}</p>
              </div>
              <span className="trail nums">{formatCents(Number(payment.amount_cents))}</span>
            </div>
          ))}
        </div>
      )}
      <p className="group-label">Accounts</p>
      {domain.accounts.length === 0 ? <Empty title="No accounts yet. Balances stay manual." /> : (
        <div className="group">
          {domain.accounts.map((account) => (
            <div key={account.id} className="group-row">
              <div><strong>{account.name}</strong></div>
              <span className="trail nums">{formatCents(Number(account.balance_cents))}</span>
            </div>
          ))}
        </div>
      )}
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