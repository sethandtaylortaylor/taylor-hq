/** Quiet hours and digest planning. No Node-only imports so the edge function can share it. */

export function minutesInZone(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function localDate(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts;
}

function clockMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour! * 60 + minute!;
}

export function inQuietHours(now: Date, start: string, end: string, timeZone: string): boolean {
  const current = minutesInZone(now, timeZone);
  const quietStart = clockMinutes(start);
  const quietEnd = clockMinutes(end);
  if (quietStart === quietEnd) return false;
  if (quietStart < quietEnd) return current >= quietStart && current < quietEnd;
  return current >= quietStart || current < quietEnd;
}

export type PlanReason = "due" | "quiet_hours" | "not_due" | "already_sent";

export function planReminder(input: {
  id: string;
  remindAt: string | null;
  lastSentAt: string | null;
  snoozedUntil: string | null;
  now: Date;
  quietStart: string;
  quietEnd: string;
  timeZone: string;
}): { id: string; send: boolean; reason: PlanReason } {
  if (input.lastSentAt) return { id: input.id, send: false, reason: "already_sent" };
  if (!input.remindAt || new Date(input.remindAt).getTime() > input.now.getTime()) {
    return { id: input.id, send: false, reason: "not_due" };
  }
  if (input.snoozedUntil && new Date(input.snoozedUntil).getTime() > input.now.getTime()) {
    return { id: input.id, send: false, reason: "not_due" };
  }
  if (inQuietHours(input.now, input.quietStart, input.quietEnd, input.timeZone)) {
    return { id: input.id, send: false, reason: "quiet_hours" };
  }
  return { id: input.id, send: true, reason: "due" };
}

export function digestIsDue(
  now: Date,
  digestAt: string,
  timeZone: string,
  lastDigestOn: string | null,
  quietStart = "21:30",
  quietEnd = "06:30",
  windowMinutes = 20,
): boolean {
  if (inQuietHours(now, quietStart, quietEnd, timeZone)) return false;
  const current = minutesInZone(now, timeZone);
  const target = clockMinutes(digestAt);
  if (current < target || current >= target + windowMinutes) return false;
  return lastDigestOn !== localDate(now, timeZone);
}

export function buildDigest(input: { dateLabel: string; events: string[]; tasks: string[]; bills: string[] }): string {
  const lines = [`Good morning. ${input.dateLabel}.`];
  lines.push(input.events.length ? `Today: ${input.events.join(", ")}.` : "Nothing on the calendar.");
  if (input.tasks.length) lines.push(`To do: ${input.tasks.join(", ")}.`);
  if (input.bills.length) lines.push(`Bills: ${input.bills.join(", ")}.`);
  return lines.join(" ");
}
