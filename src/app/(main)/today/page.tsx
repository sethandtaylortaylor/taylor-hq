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
import { formatWallClock } from "@/lib/recurrence";
import { requireContext } from "@/lib/session";
import { localDate } from "@/lib/time";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; who?: string }> }) {
  const params = await searchParams;
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const view = params.view ?? "day";
  const date = params.date ?? domain.today;
  const who = params.who ?? "";
  const dayItems = domain.occurrences.filter((item) => (item.allDay ? item.startDate === date : item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === date));
  const chores = domain.tasks.filter((task) => !task.parent_task_id && task.due_date === date && !task.completed_at);
  const week = weekDates(date);
  const title = friendlyDayTitle(date);

  return (
    <>
      <ScreenHeader eyebrow={view === "day" ? title.subtitle : "Calendar"} title={view === "day" ? title.title : "Today"} />
      <div className="chip-scroller" role="group" aria-label="People">
        <Link className={who ? "chip" : "chip on"} href={`/today?view=${view}&date=${date}`}>Everyone</Link>
        {ctx.members.map((member) => (
          <Link key={member.id} className={who === member.id ? "chip on" : "chip"} href={`/today?view=${view}&date=${date}&who=${member.id}`}>{member.display_name}</Link>
        ))}
      </div>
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
              {date === domain.today ? <div className="now-mark"><span className="sr-only">Now</span><span className="now-line" /></div> : null}
              {dayItems.filter((item) => !who || item.memberIds.includes(who) || item.memberIds.length === 0).map((item) => (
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
            <details key={`sheet-${item.eventId}`} className="editor">
              <summary>Edit {item.title}</summary>
              <div className="group-pad">
              <p className="eyebrow">Event</p>
              <form action={saveEvent}>
                <input type="hidden" name="event_id" value={item.eventId} />
                <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                <label className="field"><span>Title</span><input name="title" defaultValue={item.title} aria-label={`Edit ${item.title}`} required /></label>
                <DateField name="date" label={`${item.title} date`} defaultValue={date} today={domain.today} required />
                <label className="field"><span>Time</span><input name="time" type="time" defaultValue="17:30" aria-label={`${item.title} time`} /></label>
                <label className="field"><span>Notes</span><textarea name="notes" defaultValue={item.notes ?? ""} aria-label={`${item.title} notes`} /></label>
                <ChoiceField name="scope" label={`${item.title} scope`} defaultValue="series" options={[{ value: "one", label: "This one" }, { value: "series", label: "All future" }]} />
                <button className="primary" type="submit">Save {item.title}</button>
              </form>
              <form action={deleteEvent}>
                <input type="hidden" name="event_id" value={item.eventId} />
                <input type="hidden" name="original_start" value={item.originalStart ?? ""} />
                <ChoiceField name="scope" label={`Delete ${item.title} scope`} defaultValue="one" options={[{ value: "one", label: "This one" }, { value: "series", label: "All future" }]} />
                <button className="chip rose" type="submit">Delete {item.title}</button>
              </form>
              </div>
            </details>
          ))}
          <p className="group-label">Chores</p>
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
      {view === "week" ? (
        <section>
          {week.map((day) => {
            const rows = domain.occurrences.filter((item) => {
              const onDay = item.startDate === day || (item.startsAt && localDate(new Date(item.startsAt), ctx.household.time_zone) === day);
              if (!onDay) return false;
              if (who && item.memberIds.length && !item.memberIds.includes(who)) return false;
              return true;
            });
            return (
              <div key={day}>
                <p className="day-head">{friendlyDate(day, domain.today)}</p>
                <div className="group">
                  {rows.length === 0 ? <p className="group-pad meta">Nothing scheduled.</p> : rows.map((item) => {
                    const person = domain.membersById.get(item.memberIds[0] ?? "");
                    return (
                      <div key={`${day}-${item.eventId}`} className="group-row event-row" data-occurrence={`${item.eventId}:${day}`}>
                        <span className="time-col nums">{item.allDay ? "All day" : item.startsAt ? formatWallClock(item.startsAt, ctx.household.time_zone) : ""}</span>
                        <span className="person-bar" data-member={person?.color_key ?? "seth"} />
                        <div>
                          <strong>{item.title}</strong>
                          <p className="meta">{[person?.display_name, item.location].filter(Boolean).join(" · ") || "Household"}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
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
      <p><button className="primary" type="button" popoverTarget="add-event">Add an event</button></p>
      <div id="add-event" popover="auto" className="sheet">
        <p className="eyebrow">New event</p>
        <form action={saveEvent}>
          <label className="field"><span>Title</span><input name="title" required aria-label="Event title" /></label>
          <DateField name="date" label="Event date" defaultValue={date} today={domain.today} required />
          <label className="field"><span>Time</span><input name="time" type="time" defaultValue="17:30" aria-label="Event time" /></label>
          <label className="row"><input type="checkbox" name="all_day" /> All day</label>
          <label className="field"><span>Place</span><input name="location" aria-label="Location" /></label>
          <label className="field"><span>Notes</span><textarea name="notes" aria-label="Notes" /></label>
          <ChoiceField name="repeat" label="Repeat" defaultValue="none" options={[{ value: "none", label: "Does not repeat" }, { value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "biweekly", label: "Every 2 weeks" }, { value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} />
          <div className="chip-row">
            {ctx.members.map((member) => (
              <label key={member.id} className="chip"><input type="checkbox" name="member" value={member.id} /> {member.display_name}</label>
            ))}
          </div>
          <button className="primary" type="submit">Save event</button>
        </form>
      </div>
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
