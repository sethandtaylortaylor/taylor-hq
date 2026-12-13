import Link from "next/link";
import { saveCards, saveDinner } from "@/app/actions";
import { Empty } from "@/components/bits";
import { ClientTime } from "@/components/client-time";
import { loadDomain, cardLabel } from "@/lib/domain";
import { formatCents } from "@/lib/format";
import { formatFloatingDate } from "@/lib/recurrence";
import { requireContext } from "@/lib/session";

export default async function HomePage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const visible = domain.cards.map((card) => card.id);
  const next = domain.nextUp;
  const overdueBills = domain.payments.filter((payment) => payment.status === "unpaid" && payment.due_date < domain.today);
  const overdueChores = domain.tasks.filter((task) => task.due_date && task.due_date < domain.today && !task.completed_at && !task.parent_task_id);
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: ctx.household.time_zone }).format(new Date());

  return (
    <>
      <h1>{weekday}</h1>
      {domain.cards.length === 0 ? <Empty title="A quiet day. Nothing is asking for you right now." action={<Link className="primary tap" href="/today">Open today</Link>} /> : null}
      {domain.cards.map((card) => (
        <article key={card.id} className="card" data-testid={`card-${card.id}`}>
          <p className="eyebrow">{cardLabel(card.id)}</p>
          {card.id === "next_up" && next ? (
            <>
              <h2>{next.title}</h2>
              <p className="muted">{next.startsAt ? <ClientTime iso={next.startsAt} /> : formatFloatingDate(next.startDate ?? domain.today)}</p>
              <Link href="/today">Open the day</Link>
            </>
          ) : null}
          {card.id === "overdue" ? (
            <ul className="stack">
              {overdueBills.map((bill) => (
                <li key={bill.id} className="rose">{bill.name} · {formatCents(Number(bill.amount_cents))}</li>
              ))}
              {overdueChores.map((task) => (
                <li key={task.id} className="rose">{task.title}</li>
              ))}
            </ul>
          ) : null}
          {card.id === "bills_before_payday" ? (
            <p className="hero-num nums">{formatCents(domain.cash.billsBeforePayCents)}</p>
          ) : null}
          {card.id === "left_until_payday" ? (
            <>
              <p className="hero-num nums" data-testid="left-to-spend">{formatCents(domain.cash.leftToSpendCents)}</p>
              <p className="meta">Payday {domain.cash.nextPayDate} · {domain.cash.perDayCents != null ? `${formatCents(domain.cash.perDayCents)} a day` : ""}</p>
            </>
          ) : null}
          {card.id === "dinner" ? (
            <form action={saveDinner}>
              <label className="field">
                <span>Tonight</span>
                <input name="dinner" defaultValue={ctx.household.dinner_note ?? ""} aria-label="Dinner" />
              </label>
              <button className="primary" type="submit">Save dinner</button>
            </form>
          ) : null}
          {card.id === "church_and_kids" ? <p className="muted">Church and the kids are on the calendar this week.</p> : null}
          {card.id === "on_the_list" ? (
            <p><Link href="/family">{domain.items.filter((item) => !item.checked_at).length} still to pick up</Link></p>
          ) : null}
          {card.id === "goals" && domain.goals[0] ? (
            <p>{domain.goals[0].title} · {formatCents(Number(domain.goals[0].current_cents ?? 0))} of {formatCents(Number(domain.goals[0].target_cents ?? 0))}</p>
          ) : null}
          {card.id === "recent_updates" ? (
            <ul className="stack">{domain.activity.map((entry) => <li key={entry.id}>{entry.summary}</li>)}</ul>
          ) : null}
          <div className="chip-row">
            <form action={saveCards}>
              <input type="hidden" name="id" value={card.id} />
              <input type="hidden" name="visible" value={JSON.stringify(visible)} />
              <button className="chip" type="submit" name="op" value="up" aria-label={`Move ${cardLabel(card.id)} up`}>Up</button>
            </form>
            <form action={saveCards}>
              <input type="hidden" name="id" value={card.id} />
              <input type="hidden" name="visible" value={JSON.stringify(visible)} />
              <button className="chip" type="submit" name="op" value="down" aria-label={`Move ${cardLabel(card.id)} down`}>Down</button>
            </form>
            <form action={saveCards}>
              <input type="hidden" name="id" value={card.id} />
              <input type="hidden" name="visible" value={JSON.stringify(visible)} />
              <button className="chip" type="submit" name="op" value="hide" aria-label={`Hide ${cardLabel(card.id)}`}>Hide</button>
            </form>
          </div>
        </article>
      ))}
    </>
  );
}
