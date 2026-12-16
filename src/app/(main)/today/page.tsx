import {WeekBoard} from "@/components/week-board";
import {weekDates} from "@/lib/calendar";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { shiftDate, validDay } from "@/lib/calendar";
import Link from "next/link";
import { ScreenHeader } from "@/components/screen-header";
import { completeChore, deleteEvent, saveEvent } from "@/app/actions";
import { deleteChore, saveChoreDetails } from "@/app/setup/actions";
import { rotationAssignee } from "@/lib/schedule";
import { Empty } from "@/components/bits";
import { ChoiceField, DateField } from "@/components/fields";
import { ClientTime } from "@/components/client-time";
import { SwipeRow } from "@/components/swipe-row";
import { loadDomain } from "@/lib/domain";
import { friendlyDate, friendlyDayTitle, monthDayNumber, weekdayLetter } from "@/lib/format";

import { requireContext } from "@/lib/session";
import { localDate } from "@/lib/time";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; who?: string }> }) {
  const params = await searchParams;
  const ctx = await requireContext();
  const focus = validDay(params.date) ? params.date : undefined;
  const domain = await loadDomain(ctx, focus ?? localDate(new Date(),ctx.household.time_zone));
  const view = ["week", "month", "agenda"].includes(params.view ?? "") ? params.view! : "day";
  const date = focus ?? domain.today;
  const selected=ctx.members.filter(m=>String(params.who??"").split(",").includes(m.id)).map(m=>m.id);
  const who=selected.join(",");
  const toggle=(id:string)=>(selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]).join(",");
  const filter = who ? "&who=" + encodeURIComponent(who) : "";
  const link = (d: string, mode = view) => `/today?view=${mode}&date=${d}${filter}`;
  const events = domain.occurrences.filter(e => !who || !e.memberIds.length || e.memberIds.some(id=>selected.includes(id)));
  const dayOf = (e: typeof events[number]) => e.startsAt ? localDate(new Date(e.startsAt), ctx.household.time_zone) : e.startDate ?? "";
  const agenda = events.filter(e => dayOf(e) >= date).sort((a,b) => dayOf(a).localeCompare(dayOf(b)) || (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  const dayItems = events.filter((item) => (item.allDay ? item.startDate === date : item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === date));
  const chores = domain.tasks.filter((task) => !task.parent_task_id && task.due_date === date && !task.completed_at && (!who || !domain.assignees.some(a => a.task_id === task.id) || domain.assignees.some(a => a.task_id === task.id && selected.includes(a.member_id))));
  const week = weekDates(date);
  const title = friendlyDayTitle(date);
  const month = formatInTimeZone(new Date(date + "T12:00Z"), "UTC", "MMMM yyyy");
  const step = (n: number) => link(shiftDate(date, view, n));

  return (
    <>
      <ScreenHeader eyebrow="Family calendar" title={month} trailing={<button type="button" aria-label="Add an event" className="round-add" popoverTarget="add-event"><Plus size={21}/></button>} />
      <div className="calendar-bar">
        <Link aria-label="Previous period" href={step(-1)}><ChevronLeft /></Link>
        <strong>{view === "week" ? week.map(d=>formatInTimeZone(new Date(d+"T12:00Z"),"UTC","MMM d")).filter((_,i)=>i===0||i===6).join(" – ") : view === "month" ? "Month" : title.title + ", " + title.subtitle}</strong>
        <Link href={link(domain.today, view==="week"?"week":"day")}>Today</Link>
        <Link aria-label="Next period" href={step(1)}><ChevronRight /></Link>
      </div>
      <div className="chip-scroller" role="group" aria-label="People">
        <Link className={who ? "chip" : "chip on"} href={`/today?view=${view}&date=${date}`}>Everyone</Link>
        {ctx.members.map((member) => (
          <Link key={member.id} className={selected.includes(member.id) ? "chip on" : "chip"} href={`/today?view=${view}&date=${date}&who=${toggle(member.id)}`}><i className="dot" data-member={member.color_key}/>{member.display_name}</Link>
        ))}
      </div>
      {view !== "week" && view !== "month" && <div className="week" data-testid="week-strip">
        {week.map((day) => (
          <Link key={day} className={day === domain.today ? "is-today" : undefined} href={link(day, "day")} aria-current={day === date ? "date" : undefined} aria-label={`${weekdayLetter(day)} ${monthDayNumber(day)}, ${friendlyDate(day, domain.today)}`}>
            <span className="dow">{weekdayLetter(day)}</span>
            <span className="dom">{monthDayNumber(day)}</span>
            <span className="dots">
              {events
                .filter((item) => item.startDate === day || (item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === day))
                .flatMap((item) => item.memberIds.length ? item.memberIds : ["household"])
                .slice(0, 3)
                .map((id,i) => <i key={`${day}-${id}-${i}`} className="dot" data-member={domain.membersById.get(id)?.color_key ?? "seth"} />)}
            </span>
          </Link>
        ))}
      </div>}
      <div className="segment">
        {["day", "week", "month", "agenda"].map((item) => (
          <Link key={item} href={link(date,item)} aria-current={view === item ? "true" : undefined}>{item}</Link>
        ))}
      </div>
      {view === "day" ? (
        <section>
          {dayItems.length === 0 ? <Empty title="Nothing on this day. Add what the family needs to remember." /> : (
            <div className="group">
              {date === domain.today ? <div className="now-mark"><span className="sr-only">Now</span><span className="now-line" /></div> : null}
              {dayItems.map((item) => (
                <SwipeRow
                  key={`${item.eventId}-${item.originalStart ?? item.startDate}`}
                  testId={item.title === "Piano" ? "piano" : undefined}
                  editId={`edit-${item.eventId}`}
                  title={item.title}
                  detail={
                    <>
                      {item.allDay ? <span data-testid="all-day-date">{friendlyDate(item.startDate ?? date, domain.today)}</span> : item.startsAt ? <ClientTime iso={item.startsAt} /> : null}
                      {item.location ? ` · ${item.location}` : ""}
                      {item.memberIds[0] ? ` · ${domain.membersById.get(item.memberIds[0])?.display_name ?? ""}` : ""}
                    </>
                  }
                  leading={<span className="dot" data-member={domain.membersById.get(item.memberIds[0] ?? "")?.color_key ?? "seth"} />}
                  actions={
                    <form action={deleteEvent}>
                      <input type="hidden" name="event_id" value={item.eventId} />
                      <input type="hidden" name="scope" value={item.recurring ? "one" : "series"} />
                      <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                      <button className="swipe-delete" type="submit">Confirm</button>
                    </form>
                  }
                />
              ))}
            </div>
          )}
          {dayItems.map((item) => (
            <div key={`sheet-${item.eventId}`} className="sheet" popover="auto" id={`edit-${item.eventId}`}>
              <button className="chip" popoverTarget={`edit-${item.eventId}`} popoverTargetAction="hide">Close</button>
              <div className="group-pad">
              <p className="eyebrow">Event</p>
              <form action={saveEvent}>
                <input type="hidden" name="event_id" value={item.eventId} />
                <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                <label className="field"><span>Title</span><input name="title" defaultValue={item.title} aria-label={`Edit ${item.title}`} required /></label>
                {item.recurring && item.allDay ? <input type="hidden" name="date" value={date}/> :
                <DateField name="date" label={`${item.title} date`} defaultValue={date} today={domain.today} required />}
                {item.recurring && <p className="meta">Series edits keep the original repeat dates.</p>}
                {item.allDay ? <><input type="hidden" name="all_day" value="on"/><p>All day</p></> :
                <label className="field"><span>Time · {ctx.household.time_zone.replaceAll("_"," ")}</span><input name="time" type="time" required defaultValue={item.startsAt ? formatInTimeZone(item.startsAt,ctx.household.time_zone,"HH:mm") : ""} aria-label={`${item.title} time`} /></label>}
                <label className="field"><span>Place</span><input name="location" defaultValue={item.location ?? ""}/></label>
                <label className="field"><span>Notes</span><textarea name="notes" defaultValue={item.notes ?? ""} aria-label={`${item.title} notes`} /></label>
                {item.recurring && <ChoiceField name="scope" label={`${item.title} scope`} defaultValue="one" options={[{ value: "one", label: "This one" }, { value: "series", label: "Entire series" }]} />}
                <button className="primary" type="submit">Save {item.title}</button>
              </form>
              <form action={deleteEvent}>
                <input type="hidden" name="event_id" value={item.eventId} />
                <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                {item.recurring && <ChoiceField name="scope" label={`Delete ${item.title} scope`} defaultValue="one" options={[{ value: "one", label: "This one" }, { value: "series", label: "Entire series" }]} />}
                <button className="chip rose" type="submit">Delete {item.title}</button>
              </form>
              </div>
            </div>
          ))}
          <p className="group-label" id="chores">Chores</p>
          {chores.length === 0 ? <Empty title="No chores due this day." /> : (
            <div className="group">
              {chores.map((task) => {
                const kidIds = domain.assignees.filter((row) => row.task_id === task.id).map((row) => row.member_id);
                const who = task.due_date && kidIds.length > 1 ? rotationAssignee(kidIds, task.due_date, task.due_date) : kidIds[0];
                const whoName = who ? domain.membersById.get(who)?.display_name : null;
                return (
                  <div key={task.id} className="group-row">
                    <form action={completeChore}>
                      <input type="hidden" name="task" value={task.id} />
                      <button className="check" type="submit" aria-label={`Complete ${task.title}`} />
                    </form>
                    <details className="editor">
                      <summary>
                        <strong>{task.title}</strong>
                        <p className="meta">{whoName ? `${whoName} · ` : ""}{friendlyDate(task.due_date ?? date, domain.today)}</p>
                      </summary>
                      <form action={saveChoreDetails}>
                        <input type="hidden" name="task_id" value={task.id} />
                        <label className="field"><span>Title</span><input name="title" defaultValue={task.title} aria-label={`Chore ${task.title}`} required /></label>
                        <DateField name="due" label={`${task.title} due`} defaultValue={task.due_date ?? date} today={domain.today} required />
                        <label className="field"><span>Notes</span><textarea name="notes" defaultValue={task.notes ?? ""} aria-label={`${task.title} notes`} /></label>
                        <button className="primary" type="submit">Save {task.title}</button>
                      </form>
                      <form action={deleteChore}>
                        <input type="hidden" name="task_id" value={task.id} />
                        <button className="chip rose" type="submit">Delete {task.title}</button>
                      </form>
                    </details>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}
      {view==="week" && <WeekBoard week={week} today={domain.today} ctx={ctx} filter={filter} events={events} tasks={domain.tasks.filter(t=>!t.parent_task_id&&!t.completed_at&&t.due_date&&week.includes(t.due_date)).map(t=>({...t,people:domain.assignees.filter(a=>a.task_id===t.id).map(a=>a.member_id)})).filter(t=>!who||!t.people.length||t.people.some(id=>selected.includes(id)))}/>}
      {view === "month" ? (
        <div className="week month-grid">
          {["S","M","T","W","T","F","S"].map((d,i) => <span key={i} className="dow">{d}</span>)}
          {monthGrid(date).map((day, index) => day ? (
            <Link key={day} className={day === domain.today ? "is-today" : ""} aria-current={day === date ? "date" : undefined} href={link(day,"day")} aria-label={friendlyDate(day,domain.today)}>
              <span className="dom">{monthDayNumber(day)}</span>
              <span className="dots">{events.filter(e => dayOf(e) === day).slice(0,3).map((e,i) =>
                <i key={i} className="dot" data-member={domain.membersById.get(e.memberIds[0] ?? "")?.color_key ?? "seth"} />)}</span>
            </Link>
          ) : <span key={index} />)}
        </div>
      ) : null}
      {view === "agenda" ? (
        <section className="group">
          {agenda.length === 0 ? <Empty title="No events in the next 40 days." /> : null}
          {agenda.slice(0, 20).map((item) => (
            <Link href={link(dayOf(item),"day")} key={`${item.eventId}-${item.originalStart ?? item.startDate}`} className="group-row">
              <div><strong>{item.title}</strong><p className="meta">{friendlyDate(dayOf(item), domain.today)}</p></div>
              <span className="trail nums">{item.startsAt ? <ClientTime iso={item.startsAt}/> : "All day"}</span>
            </Link>
          ))}
          {agenda.length > 20 && <Link className="short-link" href={link(dayOf(agenda[20]!),"day")}>Continue in day view <ChevronRight size={18}/></Link>}
        </section>
      ) : null}
      <details className="compact"><summary>Apple &amp; Google Calendar</summary>
        <p className="meta">Download the household schedule for this month. Import the file into your calendar once. Later edits won’t sync automatically.</p>
        <a className="short-link" href={"/api/calendar?month="+date.slice(0,7)}>Download {month} (.ics)</a>
      </details>
      <div id="add-event" popover="auto" className="sheet composer">
        <header className="composer-head"><h2>New event</h2><button aria-label="Close" popoverTarget="add-event"><X size={19}/></button></header>
        <form key={date+who} action={saveEvent}>
          <label className="field"><span>Title</span><input name="title" placeholder="Basketball practice" required aria-label="Event title" /></label>
          <DateField name="date" label="Event date" defaultValue={date} today={domain.today} required />
          <div className="event-timing">
            <label className="field"><span>Start</span><input name="time" type="time" defaultValue="17:30" aria-label="Event time" /></label>
            <label className="field"><span>Duration</span><select name="duration" defaultValue="60">{[15,30,45,60,90,120,180,240].map(n=><option key={n} value={n}>{n%60?n+" min":n===60?"1 hour":n/60+" hours"}</option>)}</select></label>
          </div>
          <label className="row"><input type="checkbox" name="all_day" /> All day</label>
          <label className="field"><span>Repeat</span><select name="repeat">{[["none","Does not repeat"],["daily","Daily"],["weekly","Weekly"],["tue-thu","Tue & Thu"],["biweekly","Every 2 weeks"],["monthly","Monthly"],["yearly","Yearly"]].map(([key,text])=><option key={key} value={key}>{text}</option>)}</select></label>
          <div className="chip-row">
            {ctx.members.map((member) => (
              <label key={member.id} className="chip"><input type="checkbox" name="member" value={member.id} defaultChecked={selected.includes(member.id)} /> {member.display_name}</label>
            ))}
          </div>
          <details><summary>Place & notes</summary>
            <label className="field"><span>Place</span><input name="location" aria-label="Location" /></label>
            <label className="field"><span>Notes</span><textarea name="notes" aria-label="Notes" /></label>
          </details>
          <button className="primary" type="submit">Save event</button>
        </form>
      </div>
    </>
  );
}

function monthGrid(ymd: string): string[] {
  const [year, month] = ymd.split("-").map(Number);
  const first = new Date(Date.UTC(year!, month! - 1, 1));
  const days = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  const pad = (value: number) => String(value).padStart(2, "0");
  const cells = Array.from({ length: first.getUTCDay() }, () => "");
  for (let day = 1; day <= days; day += 1) cells.push(`${year}-${pad(month!)}-${pad(day)}`);
  return cells;
}
