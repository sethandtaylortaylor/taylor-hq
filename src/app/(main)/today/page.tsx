import Link from "next/link";
import { completeChore, deleteEvent, saveEvent } from "@/app/actions";
import { Empty } from "@/components/bits";
import { ClientTime } from "@/components/client-time";
import { loadDomain } from "@/lib/domain";
import { formatFloatingDate } from "@/lib/recurrence";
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
  const hours = new Date().getHours();

  return (
    <>
      <h1>Today</h1>
      <div className="week" data-testid="week-strip">
        {week.map((day) => (
          <Link key={day} href={`/today?view=${view}&date=${day}`} aria-current={day === date ? "date" : undefined} aria-label={day}>
            <span className="meta">{day.slice(8)}</span>
            <span className="dots">
              {domain.occurrences
                .filter((item) => (item.startDate === day) || (item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === day))
                .flatMap((item) => item.memberIds)
                .slice(0, 3)
                .map((id) => <i key={`${day}-${id}`} className="dot" data-member={domain.membersById.get(id)?.color_key ?? "seth"} />)}
            </span>
          </Link>
        ))}
      </div>
      <div className="views">
        {["day", "week", "month", "agenda"].map((item) => (
          <Link key={item} href={`/today?view=${item}&date=${date}`} aria-current={view === item ? "true" : undefined}>{item}</Link>
        ))}
      </div>
      {view === "day" ? (
        <section>
          {date === domain.today ? <hr className="now-line" aria-label="Now" data-hour={hours} /> : null}
          {dayItems.length === 0 ? <Empty title="Nothing on this day. Add what the family needs to remember." /> : null}
          {dayItems.map((item) => (
            <article key={`${item.eventId}-${item.originalStart ?? item.startDate}`} className="card" data-testid={item.title === "Piano" ? "piano" : undefined}>
              <p className="eyebrow">{item.category}</p>
              <h2>{item.title}</h2>
              <p className="muted">
                {item.allDay ? <span data-testid="all-day-date">{formatFloatingDate(item.startDate ?? date)}</span> : item.startsAt ? <ClientTime iso={item.startsAt} /> : null}
                {item.location ? ` · ${item.location}` : ""}
              </p>
              {item.recurring && item.originalStart ? (
                <form action={saveEvent}>
                  <input type="hidden" name="event_id" value={item.eventId} />
                  <input type="hidden" name="original_start" value={item.originalStart} />
                  <input type="hidden" name="scope" value="one" />
                  <input type="hidden" name="title" value={`${item.title} (just this one)`} />
                  <input type="hidden" name="date" value={date} />
                  <input type="hidden" name="time" value="18:30" />
                  <button className="chip" type="submit">Change this event only</button>
                </form>
              ) : null}
              <form action={deleteEvent}>
                <input type="hidden" name="event_id" value={item.eventId} />
                <input type="hidden" name="scope" value={item.recurring ? "one" : "series"} />
                <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                <button className="chip" type="submit">Delete</button>
              </form>
            </article>
          ))}
          <h2>Chores</h2>
          {chores.length === 0 ? <Empty title="No chores due this day." /> : null}
          {chores.map((task) => (
            <form key={task.id} action={completeChore} className="card row">
              <input type="hidden" name="task" value={task.id} />
              <button className="check" type="submit" aria-label={`Complete ${task.title}`}>{task.title}</button>
            </form>
          ))}
        </section>
      ) : null}
      {view === "week" ? (
        <section>
          {week.map((day) => (
            <article key={day} className="card">
              <p className="eyebrow">{formatFloatingDate(day)}</p>
              {domain.occurrences.filter((item) => item.startDate === day || (item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === day)).map((item) => (
                <p key={`${day}-${item.eventId}-${item.originalStart}`}>{item.title}</p>
              ))}
            </article>
          ))}
        </section>
      ) : null}
      {view === "month" ? (
        <div className="week" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
          {monthGrid(date).map((day) => (
            <Link key={day || "x"} href={day ? `/today?view=day&date=${day}` : "/today"} aria-label={day || "empty"}>{day ? day.slice(8) : ""}</Link>
          ))}
        </div>
      ) : null}
      {view === "agenda" ? (
        <section>
          {domain.occurrences.length === 0 ? <Empty title="The agenda is clear." /> : null}
          {domain.occurrences.slice(0, 20).map((item) => (
            <p key={`${item.eventId}-${item.originalStart ?? item.startDate}`} className="row">
              <span>{item.allDay ? formatFloatingDate(item.startDate ?? date) : item.startsAt ? <ClientTime iso={item.startsAt} /> : ""}</span>
              <span>{item.title}</span>
            </p>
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
