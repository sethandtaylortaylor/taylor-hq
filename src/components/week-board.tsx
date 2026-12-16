import { formatInTimeZone } from "date-fns-tz";
import { ListChecks, Utensils, Clock3 } from "lucide-react";
import Link from "next/link";
import type { Occurrence } from "@/lib/recurrence";
import type { AppContext } from "@/lib/session";
import { localDate } from "@/lib/time";
import { overlaps } from "@/lib/calendar";
import { createClient } from "@/lib/supabase/server";

export async function WeekBoard({
  ctx,
  week,
  today,
  events,
  tasks,
  filter,
}: {
  ctx: AppContext;
  week: string[];
  today: string;
  events: Occurrence[];
  tasks: { title: string; due_date: string | null; id: string; people: string[] }[];
  filter?: string;
}) {
  const db = await createClient();
  const { data, error } = await db
    .from("meals")
    .select("meal_date,title")
    .eq("household_id", ctx.household.id)
    .eq("slot", "dinner")
    .gte("meal_date", week[0]!)
    .lte("meal_date", week[6]!);
  const zone = ctx.household.time_zone;
  const within = events.filter((e) =>
    week.includes(e.startsAt ? localDate(new Date(e.startsAt), zone) : (e.startDate ?? "")),
  );
  const marked = overlaps(within);
  const names = (ids: string[]) =>
    ids
      .map((id) => ctx.members.find((m) => m.id === id)?.display_name)
      .filter(Boolean)
      .join(", ");
  const clock = (s: string) => formatInTimeZone(new Date(s), zone, "h:mm a");
  return (
    <section className="week-board">
      <div className="board-info">
        <span>
          {within.length} {within.length === 1 ? "event" : "events"}
        </span>
        <span>
          {tasks.length} open {tasks.length === 1 ? "task" : "tasks"}
        </span>
        {!!marked.size && (
          <span>
            <Clock3 size={14} /> {marked.size} overlapping
          </span>
        )}
      </div>
      {error && <p role="alert">Dinner plans unavailable</p>}
      <div className="days">
        {week.map((day) => {
          const date = new Date(day + "T12:00Z");
          const meal =
            (ctx.household.dinner_on === day && ctx.household.dinner_note) ||
            data?.find((m) => m.meal_date === day)?.title;
          const agenda = within
            .map((e, i) => ({ e, i }))
            .filter(({ e }) => (e.startsAt ? localDate(new Date(e.startsAt), zone) : e.startDate) === day);
          const todo = tasks.filter((t) => t.due_date === day);
          const content = (
            <>
              <div className="date-stamp">
                <span>{formatInTimeZone(date, "UTC", "EEE")}</span>
                <strong>{date.getUTCDate()}</strong>
              </div>
              <div className="slots">
                {!agenda.length && !todo.length && !meal && <span className="open-day">No plans</span>}
                {agenda.map(({ e, i }) => {
                  const key = ctx.members.find((m) => m.id === e.memberIds[0])?.color_key;
                  const tone = key ? "var(--" + key + "-dot,var(--accent))" : "var(--accent)";
                  return (
                    <div
                      className="slot"
                      key={i}
                      style={{
                        borderColor: tone,
                        background: "color-mix(in srgb," + tone + " 13%,var(--card-solid))",
                      }}
                    >
                      <span>
                        {e.startsAt
                          ? clock(e.startsAt) + (e.endsAt ? " – " + clock(e.endsAt) : "")
                          : "All day"}{" "}
                        {marked.has(i) && <em>Overlap</em>}
                      </span>
                      <b>{e.title}</b>
                      <small>
                        {[names(e.memberIds) || "Everyone", e.location].filter(Boolean).join(" · ")}
                      </small>
                    </div>
                  );
                })}
                {todo.map((t) => (
                  <div className="board-task" key={t.id}>
                    <ListChecks size={16} />
                    <span>{[t.title, names(t.people)].filter(Boolean).join(" · ")}</span>
                  </div>
                ))}
                {meal && (
                  <div className="board-meal">
                    <Utensils size={15} />
                    {meal}
                  </div>
                )}
              </div>
            </>
          );
          return filter === undefined ? (
            <div key={day} className="board-day" data-now={day === today}>
              {content}
            </div>
          ) : (
            <Link
              className="board-day"
              data-now={day === today}
              key={day}
              href={"/today?view=day&date=" + day + filter}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
