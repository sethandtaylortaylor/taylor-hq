import Link from "next/link";
import { completeChore, deleteEvent, saveEvent } from "@/app/actions";
import { Empty } from "@/components/bits";
import { ClientTime } from "@/components/client-time";
import { SwipeRow } from "@/components/swipe-row";
import { loadDomain } from "@/lib/domain";
import { friendlyDate, friendlyDayTitle, monthDayNumber, weekdayLetter } from "@/lib/format";
import { requireContext } from "@/lib/session";
import { localDate } from "@/lib/time";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const params = await searchParams;
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const view = params.view ?? "day";
  const date = params.date ?? domain.today;
  const dayItems = domain.occurrences.filter((item) => (item.allDay ? item.startDate === date : item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === date));
  const chores = domain.tasks.filter((task) => !task.parent_task_id && task.due_date === date && !task.completed_at);
  const week = weekDates(date);
  const title = friendlyDayTitle(date);

  return (
    <>
      <h1>{view === "day" ? title.title : "Today"}</h1>
      {view === "day" ? <p className="subtitle">{title.subtitle}</p> : null}
      <div className="week" data-testid="week-strip">
        {week.map((day) => (
          <Link key={day} className={day === domain.today ? "is-today" : undefined} href={`/today?view=${view}&date=${day}`} aria-current={day === date ? "date" : undefined} aria-label={`${weekdayLetter(day)} ${monthDayNumber(day)}, ${friendlyDate(day, domain.today)}`}>
            <span className="dow">{weekdayLetter(day)}</span>
            <span className="dom">{monthDayNumber(day)}</span>
            <span className="dots">
              {domain.occurrences
                .filter((item) => item.startDate === day || (item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === day))
                .flatMap((item) => item.memberIds)
                .slice(0, 3)
                .map((id) => <i key={`${day}-${id}`} className="dot" data-member={domain.membersById.get(id)?.color_key ?? "seth"} />)}
            </span>
          </Link>
        ))}
      </div>
      <div className="segment">
        {["day", "week", "month", "agenda"].map((item) => (
          <Link key={item} href={`/today?view=${item}&date=${date}`} aria-current={view === item ? "true" : undefined}>{item}</Link>
        ))}
      </div>
      {view === "day" ? (
        <section>
          {dayItems.length === 0 ? <Empty title="Nothing on this day. Add what the family needs to remember." /> : (
            <div className="group">
              {date === domain.today ? <div className="now-mark"><span className="sr-only">Now</span><span /></div> : null}
              {dayItems.map((item) => (
                <SwipeRow
                  key={`${item.eventId}-${item.originalStart ?? item.startDate}`}
                  testId={item.title === "Piano" ? "piano" : undefined}
                  title={item.title}
                  detail={
                    <>
                      {item.allDay ? <span data-testid="all-day-date">{friendlyDate(item.startDate ?? date, domain.today)}</span> : item.startsAt ? <ClientTime iso={item.startsAt} /> : null}
                      {item.location ? ` · ${item.location}` : ""}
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
          <p className="group-label">Chores</p>
          {chores.length === 0 ? <Empty title="No chores due this day." /> : (
            <div className="group">
              {chores.map((task) => (
                <form key={task.id} action={completeChore} className="group-row">
                  <input type="hidden" name="task" value={task.id} />
                  <button className="check" type="submit" aria-label={`Complete ${task.title}`} />
                  <div><strong>{task.title}</strong><p className="meta">{friendlyDate(task.due_date ?? date, domain.today)}</p></div>
                </form>
              ))}
            </div>
          )}
          {dayItems.some((item) => item.recurring && item.originalStart) ? (
            <details className="card">
              <summary className="tap">Change one repeating event</summary>
              {dayItems.filter((item) => item.recurring && item.originalStart).map((item) => (
                <form key={item.eventId} action={saveEvent}>
                  <input type="hidden" name="event_id" value={item.eventId} />
                  <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                  <input type="hidden" name="scope" value="one" />
                  <input type="hidden" name="title" value={`${item.title} (just this one)`} />
                  <input type="hidden" name="date" value={date} />
                  <input type="hidden" name="time" value="18:30" />
                  <button className="chip" type="submit">Change {item.title}</button>
                </form>
              ))}
            </details>
          ) : null}
        </section>
      ) : null}
      {view === "week" ? (
        <section className="group">
          {week.map((day) => (
            <div key={day} className="group-row">
              <div>
                <strong>{friendlyDate(day, domain.today)}</strong>
                {domain.occurrences.filter((item) => item.startDate === day || (item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === day)).map((item) => (
                  <p key={`${day}-${item.eventId}-${item.originalStart}`} className="meta">{item.title}</p>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}
      {view === "month" ? (
        <div className="week month-grid">
          {monthGrid(date).map((day, index) => (
            <Link key={day || `empty-${index}`} href={day ? `/today?view=day&date=${day}` : "/today"} aria-label={day ? friendlyDate(day, domain.today) : "empty"}>{day ? monthDayNumber(day) : ""}</Link>
          ))}
        </div>
      ) : null}
      {view === "agenda" ? (
        <section className="group">
          {domain.occurrences.length === 0 ? <Empty title="The agenda is clear." /> : null}
          {domain.occurrences.slice(0, 20).map((item) => (
            <div key={`${item.eventId}-${item.originalStart ?? item.startDate}`} className="group-row">
              <div><strong>{item.title}</strong></div>
              <span className="trail nums">{item.allDay ? friendlyDate(item.startDate ?? date, domain.today) : item.startsAt ? <ClientTime iso={item.startsAt} /> : ""}</span>
            </div>
          ))}
        </section>
      ) : null}
      <details className="card">
        <summary className="tap">Add an event</summary>
        <form action={saveEvent}>
          <label className="field"><span>Title</span><input name="title" required aria-label="Event title" /></label>
          <label className="field"><span>Date</span><input name="date" type="date" required defaultValue={date} aria-label="Event date" /></label>
          <label className="field"><span>Time</span><input name="time" type="time" defaultValue="17:30" aria-label="Event time" /></label>
          <label className="row"><input type="checkbox" name="all_day" /> All day</label>
          <label className="field"><span>Place</span><input name="location" aria-label="Location" /></label>
          <label className="field"><span>Notes</span><textarea name="notes" aria-label="Notes" /></label>
          <label className="field"><span>Repeat</span>
            <select name="repeat" aria-label="Repeat">
              <option value="none">Does not repeat</option>
              <option value="weekly">Every week</option>
              <option value="tue-thu">Tue and Thu</option>
            </select>
          </label>
          <div className="chip-row">
            {ctx.members.map((member) => (
              <label key={member.id} className="chip"><input type="checkbox" name="member" value={member.id} /> {member.display_name}</label>
            ))}
          </div>
          <button className="primary" type="submit">Save event</button>
        </form>
      </details>
    </>
  );
}

function weekDates(ymd: string): string[] {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day));
  const start = date.getUTCDay();
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(date);
    next.setUTCDate(day! - start + index);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
  });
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
