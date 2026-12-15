import Link from "next/link";
import { saveCards, saveDinner } from "@/app/actions";
import { Empty } from "@/components/bits";
import { ClientTime } from "@/components/client-time";
import { HomeFrame } from "@/components/home-frame";
import { loadDomain, cardLabel } from "@/lib/domain";
import { formatCents, friendlyDate, friendlyDayTitle, friendlyPayday } from "@/lib/format";
import { requireContext } from "@/lib/session";
import type { CardId } from "@/lib/ranking";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  const query = await searchParams;
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const visible = domain.cards.map((card) => card.id);
  const hero = domain.cards.find((card) => card.id === "left_until_payday");
  const sections = domain.cards.filter((card) => card.id !== "left_until_payday");
  const next = domain.nextUp;
  const overdueBills = domain.payments.filter((payment) => payment.status === "unpaid" && payment.due_date < domain.today);
  const overdueChores = domain.tasks.filter((task) => task.due_date && task.due_date < domain.today && !task.completed_at && !task.parent_task_id);
  const date = friendlyDayTitle(domain.today);

  if (query.empty === "1") {
    return (
      <HomeFrame title={date.title} subtitle="Today at a glance">
        <Empty title="Your home is ready when the family is." action={<Link className="primary tap" href="/setup">Set up Taylor HQ</Link>} />
      </HomeFrame>
    );
  }

  return (
    <HomeFrame title={date.title} subtitle={`${date.subtitle} · Today at a glance`}>
      {domain.cards.length === 0 ? <Empty title="Your home is ready when the family is." action={<Link className="primary tap" href="/setup">Set up Taylor HQ</Link>} /> : null}
      {hero ? (
        <article className="card hero" data-testid="card-left_until_payday">
          <p className="eyebrow">Left until payday</p>
          <p className="hero-num nums" data-testid="left-to-spend">{formatCents(domain.cash.leftToSpendCents)}</p>
          <p className="meta nums">{domain.cash.perDayCents != null ? `${formatCents(domain.cash.perDayCents)} a day` : "Add a paycheck to project"}</p>
          <p className="meta">{friendlyPayday(domain.cash.nextPayDate)}</p>
          <EditControls id={hero.id} label={cardLabel(hero.id)} visible={visible} />
        </article>
      ) : null}
      {sections.map((card) => (
        <section key={card.id} className="home-section" data-testid={`card-${card.id}`}>
          <p className="group-label">{cardLabel(card.id)}</p>
          <div className={card.id === "overdue" ? "group group-rose" : "group"}>
            {card.id === "next_up" && next ? (
              <div className="group-row">
                <span className="dot" data-member={domain.membersById.get(next.memberIds[0] ?? "")?.color_key ?? "seth"} />
                <div>
                  <strong>{next.title}</strong>
                  <p className="meta">{next.startsAt ? <ClientTime iso={next.startsAt} /> : friendlyDate(next.startDate ?? domain.today, domain.today)}</p>
                </div>
                <Link className="trail" href="/today">Day</Link>
              </div>
            ) : null}
            {card.id === "overdue" ? (
              <>
                {overdueBills.map((bill) => (
                  <div key={bill.id} className="group-row">
                    <span className="dot rose-dot" />
                    <div>
                      <strong>{bill.name}</strong>
                      <p className="meta">{friendlyDate(bill.due_date, domain.today)}</p>
                    </div>
                    <span className="trail nums">{formatCents(Number(bill.amount_cents))}</span>
                  </div>
                ))}
                {overdueChores.map((task) => (
                  <div key={task.id} className="group-row">
                    <span className="dot rose-dot" />
                    <div><strong>{task.title}</strong><p className="meta">Chore</p></div>
                  </div>
                ))}
              </>
            ) : null}
            {card.id === "bills_before_payday" ? (
              <div className="group-row">
                <div>
                  <strong>Due before payday</strong>
                  <p className="meta">{friendlyPayday(domain.cash.nextPayDate)}</p>
                </div>
                <span className="trail nums">{formatCents(domain.cash.billsBeforePayCents)}</span>
              </div>
            ) : null}
            {card.id === "dinner" ? (
              <form action={saveDinner} className="group-pad">
                <label className="field">
                  <span>Tonight</span>
                  <input name="dinner" defaultValue={ctx.household.dinner_note ?? ""} aria-label="Dinner" />
                </label>
                <button className="primary" type="submit">Save dinner</button>
              </form>
            ) : null}
            {card.id === "church_and_kids" ? <p className="group-pad">Church and the kids are on the calendar this week.</p> : null}
            {card.id === "on_the_list" ? (
              <Link className="group-row" href="/family">
                <div><strong>Shopping</strong><p className="meta">Still to pick up</p></div>
                <span className="trail nums">{domain.items.filter((item) => !item.checked_at).length}</span>
              </Link>
            ) : null}
            {card.id === "goals" && domain.goals[0] ? (
              <div className="group-row">
                <div><strong>{domain.goals[0].title}</strong></div>
                <span className="trail nums">{formatCents(Number(domain.goals[0].current_cents ?? 0))}</span>
              </div>
            ) : null}
            {card.id === "recent_updates" ? domain.activity.map((entry) => (
              <div key={entry.id} className="group-row"><div><strong>{entry.summary}</strong></div></div>
            )) : null}
          </div>
          <EditControls id={card.id} label={cardLabel(card.id)} visible={visible} />
        </section>
      ))}
    </HomeFrame>
  );
}

function EditControls({ id, label, visible }: { id: CardId; label: string; visible: CardId[] }) {
  return (
    <div className="edit-controls">
      <form action={saveCards}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="visible" value={JSON.stringify(visible)} />
        <button className="chip" type="submit" name="op" value="up" aria-label={`Move ${label} up`}>Up</button>
      </form>
      <form action={saveCards}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="visible" value={JSON.stringify(visible)} />
        <button className="chip" type="submit" name="op" value="down" aria-label={`Move ${label} down`}>Down</button>
      </form>
      <form action={saveCards}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="visible" value={JSON.stringify(visible)} />
        <button className="chip" type="submit" name="op" value="hide" aria-label={`Hide ${label}`}>Hide</button>
      </form>
    </div>
  );
}
