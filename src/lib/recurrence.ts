import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { RRule } from "rrule";
import { wallParts } from "@/lib/time";

export type EventOverride = {
  originalStart: string;
  isCancelled: boolean;
  title: string | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  notes: string | null;
};

export type EventSeries = {
  id: string;
  title: string;
  notes: string | null;
  location: string | null;
  category: string;
  allDay: boolean;
  startsAt: string | null;
  endsAt: string | null;
  startDate: string | null;
  endDate: string | null;
  timeZone: string;
  rrule: string | null;
  exdates: string[];
  memberIds: string[];
  overrides: EventOverride[];
};

export type Occurrence = {
  eventId: string;
  title: string;
  notes: string | null;
  location: string | null;
  category: string;
  allDay: boolean;
  startsAt: string | null;
  endsAt: string | null;
  startDate: string | null;
  endDate: string | null;
  originalStart: string | null;
  memberIds: string[];
  recurring: boolean;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function floating(year: number, month: number, day: number, hour = 12, minute = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
}

function ymdFromFloating(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function parseYmd(value: string): { year: number; month: number; day: number } {
  const [year, month, day] = value.split("-").map(Number);
  return { year: year!, month: month!, day: day! };
}

/** Next due date after `dueDate` for a fixed schedule. Missed dates are not stacked. */
export function nextFixedDue(rrule: string, dueDate: string): string {
  const { year, month, day } = parseYmd(dueDate);
  const dtstart = floating(year, month, day);
  const rule = new RRule({ ...RRule.parseString(rrule), dtstart });
  const next = rule.after(dtstart, false);
  if (!next) throw new Error("No later occurrence");
  return ymdFromFloating(next);
}

/** Next due date measured from the completion date. */
export function nextAfterCompletion(rrule: string, completedOn: string): string {
  const { year, month, day } = parseYmd(completedOn);
  const dtstart = floating(year, month, day);
  const rule = new RRule({ ...RRule.parseString(rrule), dtstart });
  const next = rule.after(dtstart, false);
  if (!next) throw new Error("No later occurrence");
  return ymdFromFloating(next);
}

function sameInstant(a: string, b: string): boolean {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 1000;
}

function zonedIso(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): string {
  const local = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00`;
  return fromZonedTime(local, timeZone).toISOString();
}

export function formatWallClock(iso: string, timeZone: string): string {
  return formatInTimeZone(new Date(iso), timeZone, "h:mm a");
}

export function formatFloatingDate(ymd: string): string {
  const { year, month, day } = parseYmd(ymd);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function datesOverlap(start: string, end: string, windowStartYmd: string, windowEndYmd: string): boolean {
  return start < windowEndYmd && end > windowStartYmd;
}

export function expandEvent(event: EventSeries, windowStart: Date, windowEnd: Date): Occurrence[] {
  if (event.allDay) {
    return expandAllDay(event, windowStart, windowEnd);
  }
  if (!event.startsAt || !event.endsAt) return [];
  const duration = new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime();
  const starts: { iso: string; original: string }[] = [];
  if (!event.rrule) {
    starts.push({ iso: new Date(event.startsAt).toISOString(), original: new Date(event.startsAt).toISOString() });
  } else {
    const first = wallParts(new Date(event.startsAt), event.timeZone);
    const dtstart = floating(first.year, first.month, first.day, first.hour, first.minute);
    const rule = new RRule({ ...RRule.parseString(event.rrule), dtstart });
    const from = wallParts(new Date(windowStart.getTime() - duration - 86_400_000), event.timeZone);
    const to = wallParts(new Date(windowEnd.getTime() + 86_400_000), event.timeZone);
    const hits = rule.between(
      floating(from.year, from.month, from.day, from.hour, from.minute),
      floating(to.year, to.month, to.day, to.hour, to.minute),
      true,
    );
    for (const hit of hits) {
      const iso = zonedIso(hit.getUTCFullYear(), hit.getUTCMonth() + 1, hit.getUTCDate(), hit.getUTCHours(), hit.getUTCMinutes(), event.timeZone);
      starts.push({ iso, original: iso });
    }
  }

  const occurrences: Occurrence[] = [];
  for (const start of starts) {
    if (event.exdates.some((exdate) => sameInstant(exdate, start.original))) continue;
    const when = new Date(start.iso);
    if (when.getTime() + duration < windowStart.getTime() || when.getTime() >= windowEnd.getTime()) continue;
    const override = event.overrides.find((item) => sameInstant(item.originalStart, start.original));
    if (override?.isCancelled) continue;
    const startsAt = override?.startsAt ?? start.iso;
    const endsAt = override?.endsAt ?? new Date(new Date(startsAt).getTime() + duration).toISOString();
    const shown = new Date(startsAt);
    if (shown.getTime() >= windowEnd.getTime() || new Date(endsAt).getTime() < windowStart.getTime()) continue;
    occurrences.push({
      eventId: event.id,
      title: override?.title ?? event.title,
      notes: override?.notes ?? event.notes,
      location: override?.location ?? event.location,
      category: event.category,
      allDay: false,
      startsAt,
      endsAt,
      startDate: null,
      endDate: null,
      originalStart: event.rrule ? start.original : null,
      memberIds: event.memberIds,
      recurring: Boolean(event.rrule),
    });
  }
  return occurrences.sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
}

function expandAllDay(event: EventSeries, windowStart: Date, windowEnd: Date): Occurrence[] {
  const zone = event.timeZone || "UTC";
  const windowStartYmd = ymdFromFloating(floating(wallParts(windowStart, zone).year, wallParts(windowStart, zone).month, wallParts(windowStart, zone).day));
  const windowEndParts = wallParts(windowEnd, zone);
  const windowEndYmd = ymdFromFloating(floating(windowEndParts.year, windowEndParts.month, windowEndParts.day));
  if (!event.rrule) {
    if (!event.startDate || !event.endDate) return [];
    if (!datesOverlap(event.startDate, event.endDate, windowStartYmd, windowEndYmd)) return [];
    return [allDayOccurrence(event, event.startDate, event.endDate, null)];
  }
  if (!event.startDate || !event.endDate) return [];
  const spanDays = Math.max(1, Math.round((Date.parse(`${event.endDate}T00:00:00Z`) - Date.parse(`${event.startDate}T00:00:00Z`)) / 86_400_000));
  const first = parseYmd(event.startDate);
  const dtstart = floating(first.year, first.month, first.day);
  const rule = new RRule({ ...RRule.parseString(event.rrule), dtstart });
  const from = parseYmd(windowStartYmd);
  const to = parseYmd(windowEndYmd);
  const hits = rule.between(floating(from.year, from.month, from.day), floating(to.year, to.month, to.day + 1), true);
  return hits
    .map((hit) => {
      const startDate = ymdFromFloating(hit);
      const end = floating(hit.getUTCFullYear(), hit.getUTCMonth() + 1, hit.getUTCDate() + spanDays);
      const endDate = ymdFromFloating(end);
      if (!datesOverlap(startDate, endDate, windowStartYmd, windowEndYmd)) return null;
      const original = `${startDate}T00:00:00.000Z`;
      const override = event.overrides.find(o => sameInstant(o.originalStart, original));
      if (override?.isCancelled) return null;
      return allDayOccurrence(override ? { ...event, title: override.title ?? event.title,
        location: override.location ?? event.location, notes: override.notes ?? event.notes } : event, startDate, endDate, original);
    })
    .filter((item): item is Occurrence => item != null);
}

function allDayOccurrence(event: EventSeries, startDate: string, endDate: string, originalStart: string | null): Occurrence {
  return {
    eventId: event.id,
    title: event.title,
    notes: event.notes,
    location: event.location,
    category: event.category,
    allDay: true,
    startsAt: null,
    endsAt: null,
    startDate,
    endDate,
    originalStart,
    memberIds: event.memberIds,
    recurring: Boolean(event.rrule),
  };
}
