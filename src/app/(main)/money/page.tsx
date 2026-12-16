import Link from "next/link";
import { MonthlyBudget } from "@/components/monthly-budget";
import { saveOpening } from "@/app/money/actions";
import { Empty } from "@/components/bits";
import { BillsSection, type BillItem } from "@/components/bills";
import { Checkbook, type BookEntry } from "@/components/checkbook";
import { DateField, MoneyField } from "@/components/fields";
import { ForecastCard } from "@/components/forecast-card";
import { ScreenHeader } from "@/components/screen-header";
import { TickCents } from "@/components/tick";
import { PaycheckList } from "@/components/paychecks";
import { loadDomain } from "@/lib/domain";
import { buildForecast, forecastHorizon, monthEnd, upcomingPaychecks, type PaySource, type StoredPaycheck } from "@/lib/forecast";
import { formatCents, friendlyPayday } from "@/lib/format";
import { registerBalances } from "@/lib/register";
import { repeatFromRrule } from "@/lib/schedule";
import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const query = await searchParams;
  const view = query.view === "budget" || query.view === "bills" || query.view === "paychecks" ? query.view : "register";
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
  const { data: sourceRows } = await supabase.from("income_sources").select("id, name, amount_cents, rrule, dtstart, earner_member_id, active").eq("household_id", ctx.household.id).eq("active", true);
  const { data: billRows } = await supabase.from("bills").select("id, name, rrule, autopay, notes").eq("household_id", ctx.household.id).eq("active", true);
  const { data: payRows } = await supabase.from("paychecks").select("id, income_source_id, expected_date, expected_cents, status").eq("household_id", ctx.household.id);
  const who = new Map(ctx.members.map((member) => [member.id, member.display_name]));
  const sources: PaySource[] = (sourceRows ?? []).map((source) => ({
    id: source.id as string,
    name: source.name as string,
    amountCents: Number(source.amount_cents),
    rrule: source.rrule as string,
    dtstart: source.dtstart as string,
    who: source.earner_member_id ? who.get(source.earner_member_id as string) ?? "" : "",
  }));
  const stored: StoredPaycheck[] = (payRows ?? []).map((row) => ({
    id: row.id as string,
    incomeSourceId: row.income_source_id as string,
    date: row.expected_date as string,
    amountCents: Number(row.expected_cents),
    status: row.status as StoredPaycheck["status"],
  }));
  const upcoming = upcomingPaychecks(sources, stored, domain.today, forecastHorizon(domain.today, 8));
  // A one-time payment may be scheduled beyond the rolling forecast window.
  const distant = upcomingPaychecks(sources.filter(s => s.rrule==="FREQ=ONCE"), stored, domain.today, "9999-12-31")
    .filter(item => item.date > forecastHorizon(domain.today,8));
  const futureDeposits = book.filter((entry) => entry.date > domain.today && entry.amountCents > 0 && entry.link !== "Paycheck").map((entry) => ({
    id: entry.id,
    date: entry.date,
    amountCents: entry.amountCents,
    name: entry.payee,
  }));
  const forecast = buildForecast({
    asOf: domain.today,
    currentCents: balances.currentCents,
    horizon: forecastHorizon(domain.today, 6),
    monthEnd: monthEnd(domain.today),
    paychecks: upcoming.map((item) => ({ id: item.id ?? `${item.incomeSourceId}-${item.date}`, date: item.date, amountCents: item.amountCents, status: "expected" as const, name: item.name })),
    bills: domain.payments.map((payment) => ({ id: payment.id, date: payment.due_date, amountCents: Number(payment.amount_cents), status: payment.status, name: payment.name })),
    deposits: futureDeposits,
  });
  const gap = domain.cash.nextPeriod?.gapCents ?? 0;
  const others = domain.accounts.filter((item) => item.kind !== "checking");
  const monthKey = domain.today.slice(0, 7);
  const spent = new Map<string, number>();
  for (const entry of book) {
    if (entry.date > domain.today || !entry.date.startsWith(monthKey) || entry.amountCents >= 0) continue;
    const key = entry.category || "Other";
    spent.set(key, (spent.get(key) ?? 0) + Math.abs(entry.amountCents));
  }
  const spending = [...spent.entries()].sort((a, b) => b[1] - a[1]);
  const biggest = spending[0]?.[1] ?? 1;
  return (
    <>
      <ScreenHeader eyebrow="Household finances" title="Money" />
      <nav className="views" aria-label="Money sections">
        <Link href="/money" aria-current={view === "register" ? "true" : undefined}>Register</Link>
        <Link href="/money?view=budget" aria-current={view === "budget" ? "true" : undefined}>Budget</Link>
        <Link href="/money?view=bills" aria-current={view === "bills" ? "true" : undefined}>Bills</Link>
        <Link aria-label="Paychecks" href="/money?view=paychecks" aria-current={view === "paychecks" ? "true" : undefined}>Pay</Link>
      </nav>
      {view === "register" && (account ? (
        <article className="card hero balance-card">
          <p className="eyebrow">Checking balance</p><div className="balance-line">
            <TickCents cents={balances.currentCents} testId="balance-current" />
            <span className="pill-stat nums" data-testid="balance-cleared">Cleared {formatCents(balances.clearedCents)}</span>
          </div>
          {nextPay && <Link className="short-link" href="/money?view=budget"><span>Left until payday</span><strong className="nums" data-testid="left-to-spend">{formatCents(domain.cash.leftToSpendCents)}</strong></Link>}
          <ForecastCard forecast={forecast} lowestCents={forecast.lowestCents} compact />
        </article>
      ) : (
        <article className="card">
          <p className="eyebrow">Checking</p>
          <h2>Add a starting balance</h2>
          <form action={saveOpening}>
            <MoneyField name="amount" label="Starting balance" required />
            <DateField name="date" label="Starting balance date" defaultValue={domain.today} today={domain.today} required />
            <button className="primary" type="submit">Save checking</button>
          </form>
        </article>
      ))}
      {view === "register" ? (
      <>
      <Checkbook entries={book} today={domain.today} members={ctx.members.map((member) => ({ id: member.id, display_name: member.display_name }))} />
      </>
      ) : null}
      {view === "budget" && <>
        <MonthlyBudget domain={domain} />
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
      {spending.length > 0 ? (
        <section>
          <p className="group-label">Checking outflows this month</p>
          <div className="group">
            {spending.map(([name, cents]) => (
              <div key={name} className="group-pad">
                <div className="group-row">
                  <strong>{name}</strong>
                  <span className="trail nums">{formatCents(cents)}</span>
                </div>
                <div className="progress" role="presentation"><span style={{ width: `${Math.round((cents / biggest) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      </>}
      {view === "paychecks" ? <PaycheckList items={[...upcoming,...distant]} deposits={futureDeposits} today={domain.today} members={ctx.members.map((member) => ({ id: member.id, display_name: member.display_name }))} /> : null}
      {view === "bills" ? <BillsSection
        today={domain.today}
        bills={domain.payments.map((payment): BillItem => {
          const template = (billRows ?? []).find((bill) => bill.id === payment.bill_id);
          return {
            paymentId: payment.id,
            billId: payment.bill_id,
            name: payment.name,
            amountCents: Number(payment.amount_cents),
            dueDate: payment.due_date,
            status: payment.status,
            autopay: Boolean(template?.autopay),
            repeat: repeatFromRrule(template?.rrule as string | null),
            notes: (template?.notes as string | null) ?? "",
          };
        })}
      /> : null}
      {view === "register" && others.length > 0 ? (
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
      {view === "budget" && <>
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
      </>}
    </>
  );
}
