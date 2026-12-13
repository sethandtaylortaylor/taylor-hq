import { payBill } from "@/app/actions";
import { Empty } from "@/components/bits";
import { loadDomain } from "@/lib/domain";
import { formatCents } from "@/lib/format";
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
        <p className="meta nums">{domain.cash.perDayCents != null ? `${formatCents(domain.cash.perDayCents)} a day` : "Add a paycheck to project"} · payday {domain.cash.nextPayDate ?? "not set"}</p>
      </article>
      {domain.cash.nextPeriod ? (
        <article className={`card ${domain.cash.nextPeriod.shortfall ? "rose" : ""}`} data-testid="next-period">
          <p className="eyebrow">Next period</p>
          <p className="hero-num nums" data-testid="shortfall">{formatCents(gap, { dropZeroCents: true })}</p>
          {domain.cash.nextPeriod.shortfall ? <p>Shortfall warning. Projected bills are more than the paycheck.</p> : <p className="ok">The next paycheck covers the bills.</p>}
        </article>
      ) : <Empty title="Add an expected paycheck to see the next period." />}
      <h2>Bills</h2>
      {domain.payments.length === 0 ? <Empty title="No bills yet. Add one from the plus button." /> : null}
      {domain.payments.map((payment) => (
        <article key={payment.id} className="card row">
          <div>
            <strong>{payment.name}</strong>
            <p className="meta">{payment.due_date} · {formatCents(Number(payment.amount_cents))} · {payment.status}</p>
          </div>
          {payment.status === "unpaid" ? (
            <form action={payBill}>
              <input type="hidden" name="payment" value={payment.id} />
              <button className="primary" type="submit" aria-label={`Mark ${payment.name} paid`}>Paid</button>
            </form>
          ) : <span className="ok">Paid</span>}
        </article>
      ))}
      <h2>Accounts</h2>
      {domain.accounts.length === 0 ? <Empty title="No accounts yet. Balances stay manual." /> : null}
      {domain.accounts.map((account) => (
        <p key={account.id} className="row"><span>{account.name}</span><span className="nums">{formatCents(Number(account.balance_cents))}</span></p>
      ))}
      <h2>Goals</h2>
      {domain.goals.length === 0 ? <Empty title="A money goal will show its progress here." /> : null}
      {domain.goals.map((goal) => {
        const target = Number(goal.target_cents ?? 0);
        const current = Number(goal.current_cents ?? 0);
        const width = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
        return (
          <article key={goal.id} className="card">
            <h2>{goal.title}</h2>
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-label={`${goal.title} progress`}><span style={{ width: `${width}%` }} /></div>
            <p className="meta nums">{formatCents(current)} of {formatCents(target)}</p>
          </article>
        );
      })}
    </>
  );
}
