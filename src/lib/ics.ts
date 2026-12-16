import { formatInTimeZone } from "date-fns-tz";

export type IcsEvent = {
  id: string;
  title: string;
  notes: string | null;
  location: string | null;
  allDay: boolean;
  startsAt: string | null;
  endsAt: string | null;
  startDate: string | null;
  endDate: string | null;
  timeZone: string;
  rrule: string | null;
};

function escapeText(value: string): string {
  return value.replace(/\r/g, "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function eventsToIcs(events: IcsEvent[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Taylor HQ//EN", "CALSCALE:GREGORIAN"];
  for (const event of events) {
    lines.push("BEGIN:VEVENT", `UID:${event.id}@taylor-hq`, `SUMMARY:${escapeText(event.title)}`);
    if (event.allDay && event.startDate && event.endDate) {
      lines.push(`DTSTART;VALUE=DATE:${event.startDate.replaceAll("-", "")}`);
      lines.push(`DTEND;VALUE=DATE:${event.endDate.replaceAll("-", "")}`);
    } else if (event.startsAt) {
      lines.push(`DTSTART;TZID=${event.timeZone}:${formatInTimeZone(new Date(event.startsAt), event.timeZone, "yyyyMMdd'T'HHmmss")}`);
      if (event.endsAt) {
        lines.push(`DTEND;TZID=${event.timeZone}:${formatInTimeZone(new Date(event.endsAt), event.timeZone, "yyyyMMdd'T'HHmmss")}`);
      }
    }
    if (event.rrule) lines.push(`RRULE:${event.rrule}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.notes) lines.push(`DESCRIPTION:${escapeText(event.notes)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
