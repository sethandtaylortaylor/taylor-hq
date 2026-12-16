import {WeekBoard} from "@/components/week-board";
import {validDay,weekDates,shiftDate} from "@/lib/calendar";
import Link from "next/link";
import { KitchenClock } from "@/components/kitchen-clock";
import { requireContext } from "@/lib/session";
import { loadEvents } from "@/lib/domain";
import { friendlyDayTitle, friendlyDate } from "@/lib/format";
import { formatWallClock } from "@/lib/recurrence";
import { localDate } from "@/lib/time";
import { createClient } from "@/lib/supabase/server";
import { ThemeSync } from "@/components/offline";

export const dynamic = "force-dynamic";

export default async function Kitchen({searchParams}:{searchParams:Promise<{week?:string}>}) {
  const ctx = await requireContext();
  const zone = ctx.household.time_zone;
  const today = localDate(new Date(),zone);
  const db = await createClient();
  const date=(await searchParams).week;
  if(validDay(date)){
    const week=weekDates(date);
    const [events,chores,assigned]=await Promise.all([loadEvents(ctx,date),
    db.from("tasks").select("id,title,due_date").eq("household_id",ctx.household.id).eq("is_chore",true).gte("due_date",week[0]!).lte("due_date",week[6]!).is("deleted_at",null).is("parent_task_id",null).is("completed_at",null),
    db.from("task_assignees").select("task_id,member_id")]);
    if(chores.error||assigned.error)throw new Error("Chores unavailable");
    return <main className="kitchen"><ThemeSync theme={ctx.prefs.theme}/><header><h1>{friendlyDate(week[0]!,today)} – {friendlyDate(week[6]!,today)}</h1><KitchenClock zone={zone}/></header>
    <nav className="month-nav"><Link href={"/kitchen?week="+shiftDate(date,"week",-1)}>← Previous</Link><Link href="/kitchen">Today</Link><Link href={"/kitchen?week="+shiftDate(date,"week",1)}>Next →</Link></nav>
    <WeekBoard ctx={ctx} week={week} today={today} events={events} tasks={chores.data.map(t=>({...t,people:assigned.data.filter(a=>a.task_id===t.id).map(a=>a.member_id)}))}/></main>
  }
  const [events,chores,assigned,meal] = await Promise.all([loadEvents(ctx),
    db.from("tasks").select("id,title").eq("household_id",ctx.household.id).eq("is_chore",true).eq("due_date",today).is("deleted_at",null).is("parent_task_id",null).is("completed_at",null),
    db.from("task_assignees").select("task_id,member_id"),db.from("meals").select("title").eq("household_id",ctx.household.id).eq("slot","dinner").eq("meal_date",today).limit(1).maybeSingle()]);
  const {title,subtitle} = friendlyDayTitle(today);
  const schedule = events.filter(e => e.endsAt ? Date.parse(e.endsAt)>new Date().getTime() : (e.startDate ?? "")>=today).slice(0,8);
  if (chores.error || assigned.error || meal.error) throw new Error("Kitchen data unavailable");
  const tasks = chores.data ?? [];
  const domain = {assignees:assigned.data ?? [], membersById:new Map(ctx.members.map(m=>[m.id,m]))};
  const dinner = (ctx.household.dinner_on === today && ctx.household.dinner_note) || meal.data?.title;
  return <main className="kitchen">
    <ThemeSync theme={ctx.prefs.theme}/>
    <header><div><p className="eyebrow">{subtitle}</p><h1>{title}</h1></div><KitchenClock zone={zone}/></header>
    <Link className="short-link" href={"/kitchen?week="+today}>View full week →</Link>
    <div className="k-columns">
      <section><h2>Up next</h2>
        <div className="group">
          {!schedule.length && <p className="group-pad">No upcoming events.</p>}
          {schedule.map(e => <div key={e.eventId+(e.startsAt ?? e.startDate)} className="group-row">
            <span className="dot" data-member={domain.membersById.get(e.memberIds[0] ?? "")?.color_key ?? "seth"}/>
            <div><strong>{e.title}</strong><p className="meta">{[friendlyDate(e.startsAt ? localDate(new Date(e.startsAt),zone) : e.startDate ?? today,today),e.startsAt ? formatWallClock(e.startsAt,zone) : "All day",...e.memberIds.map(id=>domain.membersById.get(id)?.display_name)].filter(Boolean).join(" · ")}</p></div>
          </div>)}
        </div>
      </section>
      <section><h2>Tonight</h2>
        <article className="brief"><span className="brief-label">Dinner</span><strong>{dinner || "Still deciding"}</strong></article>
        <h2>Chores</h2>
        <div className="group">
          {!tasks.length && <p className="group-pad">All clear for today.</p>}
          {tasks.map(t => <div className="group-row" key={t.id}><strong>{t.title}</strong><span className="trail">{domain.assignees.filter(a=>a.task_id===t.id).map(a=>domain.membersById.get(a.member_id)?.display_name).join(", ")}</span></div>)}
        </div>
      </section>
    </div>
    <Link className="short-link" href="/family">Exit kitchen display</Link>
  </main>;
}
