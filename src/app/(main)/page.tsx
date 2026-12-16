import Link from "next/link";
import { ShoppingCart, Banknote, Calendar, ChevronRight, Receipt } from "lucide-react";
import { completeChore, saveCards, saveDinner } from "@/app/actions";
import { HomeFrame } from "@/components/home-frame";
import { TickCents } from "@/components/tick";
import { loadDomain, cardLabel } from "@/lib/domain";
import { formatCents, friendlyDate, friendlyDayTitle, friendlyPayday } from "@/lib/format";

import { rotationAssignee } from "@/lib/schedule";
import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ClientTime } from "@/components/client-time";
import { localDate } from "@/lib/time";
import type { CardId } from "@/lib/ranking";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ empty?: string }> }) {
  const query = await searchParams;
  const ctx = await requireContext();
  const db = await createClient();
  const [domain,meal] = await Promise.all([loadDomain(ctx),db.from("meals").select("title")
    .eq("household_id",ctx.household.id).eq("slot","dinner").eq("meal_date",localDate(new Date(),ctx.household.time_zone)).limit(1).maybeSingle()]);
  const visible = domain.cards.map((card) => card.id);
  const hero = domain.cards.find((card) => card.id === "left_until_payday");
  const sections = domain.cards.filter(card => !["left_until_payday","church_and_kids","on_the_list"].includes(card.id));
  const date = friendlyDayTitle(domain.today);
  const zone = ctx.household.time_zone;

  if (query.empty === "1") {
    return (
      <HomeFrame eyebrow="Today at a glance" title="Welcome to Taylor HQ" showEdit={false}>
        <Link className="primary block" href="/setup">Set up Taylor HQ</Link>
        <div className="group checklist">
          <Link className="group-row" href="/setup?step=pay"><Banknote size={20} aria-hidden /><div><strong>Add your paycheck</strong><p className="meta">So the forecast knows what is coming in</p></div><ChevronRight size={18} aria-hidden /></Link>
          <Link className="group-row" href="/setup?step=bills"><Receipt size={20} aria-hidden /><div><strong>Add bills</strong><p className="meta">Rent, utilities, and what repeats</p></div><ChevronRight size={18} aria-hidden /></Link>
          <Link className="group-row" href="/setup?step=rhythm"><Calendar size={20} aria-hidden /><div><strong>Add this week&apos;s events</strong><p className="meta">Church, school, and practice</p></div><ChevronRight size={18} aria-hidden /></Link>
        </div>
      </HomeFrame>
    );
  }

  const current = domain.cash.availableCents;
  const lowest = current - domain.cash.billsBeforePayCents;
  const paydayAmount = domain.cash.nextPeriod?.inflowCents ?? null;
  const todayEvents = domain.occurrences.filter((item) => (item.allDay ? item.startDate === domain.today : item.startsAt && localDate(new Date(item.startsAt), zone) === domain.today));
  const remaining = todayEvents.filter(e => !e.endsAt || Date.parse(e.endsAt) > new Date().getTime());
  const next = domain.occurrences.find(e => e.startDate ? e.startDate > domain.today : e.startsAt && Date.parse(e.startsAt) > new Date().getTime());
  const shownEvents = remaining.length ? remaining.slice(0,3) : next ? [next] : [];
  const lead = shownEvents[0];
  const leadDate = lead?.startsAt ? localDate(new Date(lead.startsAt), zone) : lead?.startDate ?? domain.today;
  const dinner = ctx.household.dinner_on === domain.today ? ctx.household.dinner_note : "";
  const overdueBills = domain.payments.filter((payment) => payment.status === "unpaid" && payment.due_date < domain.today);
  const overdueChores = domain.tasks.filter((task) => task.due_date && task.due_date < domain.today && !task.completed_at && !task.parent_task_id);
  const todayChores = domain.tasks.filter((task) => task.is_chore && !task.parent_task_id && task.due_date === domain.today && !task.completed_at);
  const upcomingBills = domain.payments.filter((payment) => payment.status === "unpaid" && payment.due_date >= domain.today).sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 3);
  const birthdays = ctx.members.flatMap((member) => {
    if (!member.birthdate) return [];
    const next = nextBirthday(member.birthdate, domain.today);
    return next ? [{ name: member.display_name, date: next, color: member.color_key }] : [];
  }).filter((item) => item.date <= addDays(domain.today, 60)).slice(0, 3);

  return (
    <HomeFrame eyebrow={date.subtitle + " · " + ctx.member.display_name} title={date.title}>
      {domain.cards.length === 0 ? (
        <Link className="primary block" href="/setup">Set up Taylor HQ</Link>
      ) : null}
      <Link href={"/today?date=" + leadDate} className="brief">
        <span className="brief-label"><Calendar size={17}/> {lead ? friendlyDate(leadDate,domain.today) + " · Up next" : "Family calendar"} <ChevronRight size={18}/></span>
        <strong>{lead?.title ?? "No upcoming events"}</strong>
        <span>{lead ? <>{lead.startsAt ? <ClientTime iso={lead.startsAt}/> : "All day"}{[lead.location,...lead.memberIds.map(id=>domain.membersById.get(id)?.display_name)].filter(Boolean).map((text,i)=><span key={i}> · {text}</span>)}</> : "Open the calendar to plan your week"}</span>
      </Link>
      <div className="duo">
        <Link href="/money?view=bills"><Receipt size={19}/>Bills due today<strong>{domain.payments.filter(p => p.status === "unpaid" && p.due_date === domain.today).length}</strong></Link>
        <Link href="/family/lists"><ShoppingCart size={19}/>On the lists<strong>{domain.items.filter(i => !i.checked_at).length}</strong></Link>
      </div>
      {hero ? (
        <article className="card hero" data-testid="card-left_until_payday">
          <p className="eyebrow">Cash balance</p>
          <TickCents cents={current} />
          <details className="compact"><summary>Payday breakdown</summary><div className="stat-grid">
            <p><span className="meta">Lowest before payday</span><strong className={lowest < 0 ? "rose nums" : "nums"}>{formatCents(lowest)}</strong></p>
            <p><span className="meta">{friendlyPayday(domain.cash.nextPayDate)}</span><strong className="nums">{paydayAmount != null ? formatCents(paydayAmount) : "—"}</strong></p>
            <p><span className="meta">Bills before payday</span><strong className="nums">{formatCents(domain.cash.billsBeforePayCents)}</strong></p>
          </div>
          </details><p className="meta" data-testid="left-to-spend">{formatCents(domain.cash.leftToSpendCents)} left after bills.</p>
          <EditControls id={hero.id} label={cardLabel(hero.id)} visible={visible} />
        </article>
      ) : null}
      {sections.map((card) => (
        <section key={card.id} className={card.id === "next_up" && shownEvents.length <= 1 ? "home-section edit-only" : "home-section"} data-testid={`card-${card.id}`}>
          <p className="group-label">{card.id === "overdue" ? "Needs attention" : card.id === "next_up" ? ("Later today") : card.id === "dinner" ? "Dinner tonight" : cardLabel(card.id)}</p>
          <div className={card.id === "overdue" ? "group group-soft" : "group"}>
            {card.id === "next_up" ? shownEvents.slice(1).map((item) => {
              const person = domain.membersById.get(item.memberIds[0] ?? "");
              return (
                <Link key={`${item.eventId}-${item.originalStart ?? item.startDate}`} className="group-row" href="/today">
                  <span className="dot" data-member={person?.color_key ?? "seth"} />
                  <div>
                    <strong>{item.title}</strong>
                    <p className="meta">{item.startsAt ? <ClientTime iso={item.startsAt}/> : "All day"}{person ? ` · ${person.display_name}` : ""}</p>
                  </div>
                </Link>
              );
            }) : null}
            {card.id === "overdue" ? (
              <>
                {overdueBills.map((bill) => (
                  <Link key={bill.id} className="group-row" href="/money?view=bills">
                    <span className="dot rose-dot" />
                    <div>
                      <strong>{bill.name}</strong>
                      <p className="meta">{friendlyDate(bill.due_date, domain.today)}</p>
                    </div>
                    <span className="trail nums">{formatCents(Number(bill.amount_cents))}</span>
                  </Link>
                ))}
                {overdueChores.map((task) => (
                  <Link key={task.id} className="group-row" href="/today">
                    <span className="dot rose-dot" />
                    <div><strong>{task.title}</strong><p className="meta">Chore</p></div>
                  </Link>
                ))}
                {overdueBills.length + overdueChores.length === 0 ? <p className="group-pad meta">Nothing overdue.</p> : null}
              </>
            ) : null}
            {card.id === "dinner" ? (
              <details className="compact"><summary>{dinner || "Plan tonight’s dinner"}</summary><form action={saveDinner} className="group-pad">
                <label className="field">
                  <span>Tonight</span>
                  <input name="dinner" defaultValue={dinner ?? ""} aria-label="Dinner" />
                </label>
                <button className="primary" type="submit">Save dinner</button>
              </form></details>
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
            {card.id === "goals" && domain.goals[0] ? (
              <div className="group-row">
                <div><strong>{domain.goals[0].title}</strong><p className="meta">Saved so far</p></div>
                <span className="trail nums">{formatCents(Number(domain.goals[0].current_cents ?? 0))}</span>
              </div>
            ) : null}
            {card.id === "recent_updates" && <details className="compact"><summary>Family activity</summary>
              {domain.activity.slice(0,4).map(row => <div key={row.id} className="group-row">{row.summary}</div>)}
            </details>}
          </div>
          <EditControls id={card.id} label={cardLabel(card.id)} visible={visible} />
        </section>
      ))}
      {remaining.length > 3 && <Link className="short-link" href="/today">Full calendar · {remaining.length} events <ChevronRight size={16}/></Link>}
      {!dinner && <Link className="short-link" href="/family/meals">{meal.data?.title ? "Dinner · " + meal.data.title : "Plan tonight’s dinner"} <ChevronRight size={16}/></Link>}
      {todayChores.length ? (
        <section>
          <p className="group-label">Chores</p>
          <div className="group">
            {todayChores.map((task) => {
              const kidIds = domain.assignees.filter((row) => row.task_id === task.id).map((row) => row.member_id);
              const who = task.due_date && kidIds.length > 1 ? rotationAssignee(kidIds, task.due_date, domain.today) : kidIds[0];
              const name = who ? domain.membersById.get(who)?.display_name : null;
              return (
                <div key={task.id} className="group-row">
                  <form action={completeChore}><input type="hidden" name="task" value={task.id}/><button className="check" aria-label={"Complete "+task.title}/></form>
                  <div>
                    <strong>{task.title}</strong>
                    <p className="meta">{name ? `${name}'s turn` : "Unassigned"}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
      {upcomingBills.length || birthdays.length ? (
        <section>
          <p className="group-label">Coming up</p>
          <div className="group">
            {upcomingBills.map((bill) => (
              <Link key={bill.id} className="group-row" href="/money?view=bills">
                <div>
                  <strong>{bill.name}</strong>
                  <p className="meta">{friendlyDate(bill.due_date, domain.today)}</p>
                </div>
                <span className="trail nums">{formatCents(Number(bill.amount_cents))}</span>
              </Link>
            ))}
            {birthdays.map((item) => (
              <div key={`${item.name}-${item.date}`} className="group-row">
                <span className="dot" data-member={item.color} />
                <div>
                  <strong>{item.name}</strong>
                  <p className="meta">Birthday · {friendlyDate(item.date, domain.today)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </HomeFrame>
  );
}

function addDays(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + days, 12));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function nextBirthday(birthdate: string, today: string): string | null {
  const [, month, day] = birthdate.split("-");
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-${month}-${day}`;
  return thisYear >= today ? thisYear : `${year + 1}-${month}-${day}`;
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
