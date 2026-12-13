import { fromZonedTime } from "date-fns-tz";
import { wallParts } from "@/lib/time";

export type QuickKind = "task" | "event" | "list_item" | "bill" | "note" | "deposit" | "payment";

export type MemberRef = { id: string; displayName: string };

export type ParsedQuickAdd = {
  kind: QuickKind;
  title: string;
  memberId: string | null;
  memberName: string | null;
  date: string | null;
  hour: number | null;
  minute: number | null;
  startsAt: string | null;
  amountCents: number | null;
  rrule: string | null;
  repeatLabel: string | null;
};

const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

const DAYS: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function shift(year: number, month: number, day: number, days: number): { year: number; month: number; day: number } {
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function weekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

function titleCase(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return "Untitled";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function to24(hour: number, minute: number, meridiem: string | undefined): { hour: number; minute: number } {
  let next = hour;
  if (meridiem) {
    const pm = meridiem.toLowerCase().startsWith("p");
    if (pm && next < 12) next += 12;
    if (!pm && next === 12) next = 0;
  } else if (next >= 1 && next <= 6) {
    next += 12;
  }
  return { hour: next, minute };
}

export function parseQuickAdd(
  text: string,
  options: { now: Date; timeZone: string; members: MemberRef[]; forcedKind?: QuickKind },
): ParsedQuickAdd {
  let working = text.trim();
  let member: MemberRef | null = null;
  const mention = working.match(/@([A-Za-z][A-Za-z'-]*)/);
  if (mention) {
    const needle = mention[1]!.toLowerCase();
    member = options.members.find((item) => item.displayName.toLowerCase() === needle)
      ?? options.members.find((item) => item.displayName.toLowerCase().startsWith(needle))
      ?? null;
    working = working.replace(mention[0], " ");
  }

  let amountCents: number | null = null;
  const amount = working.match(/\$\s*(\d+(?:\.\d{1,2})?)/) ?? working.match(/\b(?:deposit|payment|paycheck)\s+(\d+(?:\.\d{1,2})?)\b/i);
  if (amount) {
    amountCents = Math.round(Number(amount[1]) * 100);
    working = working.replace(amount[0], " ");
  }

  let rrule: string | null = null;
  let repeatLabel: string | null = null;
  let monthDay: number | null = null;
  const monthly = working.match(/\bmonthly\s+on\s+the\s+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (monthly) {
    monthDay = Number(monthly[1]);
    rrule = `FREQ=MONTHLY;BYMONTHDAY=${monthDay}`;
    repeatLabel = `monthly on the ${monthDay}`;
    working = working.replace(monthly[0], " ");
  }
  const everyDay = working.match(/\bevery\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/i);
  if (everyDay) {
    const named = DAYS[everyDay[1]!.toLowerCase()];
    if (named != null) {
      rrule = `FREQ=WEEKLY;BYDAY=${BYDAY[named]}`;
      repeatLabel = `every ${everyDay[1]}`;
    }
    working = working.replace(everyDay[0], " ");
  } else if (/\b(biweekly|every\s+2\s+weeks)\b/i.test(working)) {
    rrule = "FREQ=WEEKLY;INTERVAL=2";
    repeatLabel = "every 2 weeks";
    working = working.replace(/\b(biweekly|every\s+2\s+weeks)\b/i, " ");
  } else if (/\bweekly\b/i.test(working)) {
    rrule = "FREQ=WEEKLY";
    repeatLabel = "weekly";
    working = working.replace(/\bweekly\b/i, " ");
  }

  let day: number | null = null;
  if (everyDay) {
    day = DAYS[everyDay[1]!.toLowerCase()] ?? null;
  }
  const dayMatch = working.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/i);
  if (dayMatch) {
    day = DAYS[dayMatch[1]!.toLowerCase()] ?? null;
    working = working.replace(dayMatch[0], " ");
  }
  if (rrule === "FREQ=WEEKLY" && day != null) rrule = `FREQ=WEEKLY;BYDAY=${BYDAY[day]}`;

  let time: { hour: number; minute: number } | null = null;
  const timeMatch = working.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i);
  if (timeMatch) {
    const hour = Number(timeMatch[1]);
    const minute = timeMatch[2] ? Number(timeMatch[2]) : 0;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && (timeMatch[3] || hour <= 12)) {
      time = to24(hour === 0 ? 12 : hour, minute, timeMatch[3]);
      working = working.replace(timeMatch[0], " ");
    }
  }

  const hasDeposit = /\b(deposit|paycheck)\b/i.test(text) && amountCents != null && !/\bbills?\b/i.test(text);
  const hasBill = /\bbills?\b/i.test(text) || (amountCents != null && rrule != null && !hasDeposit);
  const hasPayment = amountCents != null && !hasBill && !hasDeposit;
  const hasList = /\b(buy|grocery|groceries|list)\b/i.test(working);
  working = working.replace(/\b(buy|bill|deposit|paycheck|payment)\b/gi, " ");
  const kind: QuickKind = options.forcedKind
    ?? (hasDeposit ? "deposit" : hasBill ? "bill" : hasPayment ? "payment" : hasList ? "list_item" : time || day != null ? "event" : "task");

  const today = wallParts(options.now, options.timeZone);
  let date: string | null = null;
  if (monthDay != null) {
    const thisMonth = monthDay >= today.day ? today.month : today.month === 12 ? 1 : today.month + 1;
    const year = monthDay >= today.day ? today.year : today.month === 12 ? today.year + 1 : today.year;
    date = ymd(year, thisMonth, monthDay);
  } else if (day != null || (kind === "event" && time)) {
    const target = day ?? weekday(today.year, today.month, today.day);
    let delta = (target - weekday(today.year, today.month, today.day) + 7) % 7;
    if (delta === 0 && time) {
      const nowMinutes = today.hour * 60 + today.minute;
      const then = time.hour * 60 + time.minute;
      if (then <= nowMinutes) delta = 7;
    }
    if (day == null && time) {
      const nowMinutes = today.hour * 60 + today.minute;
      const then = time.hour * 60 + time.minute;
      delta = then <= nowMinutes ? 1 : 0;
    }
    const next = shift(today.year, today.month, today.day, delta);
    date = ymd(next.year, next.month, next.day);
  } else if (kind === "deposit" || kind === "payment") {
    date = ymd(today.year, today.month, today.day);
  }

  let startsAt: string | null = null;
  if (date && time && kind === "event") {
    const local = `${date}T${pad(time.hour)}:${pad(time.minute)}:00`;
    startsAt = fromZonedTime(local, options.timeZone).toISOString();
  }

  const titled = titleCase(working);
  const title = titled === "Untitled" && kind === "deposit" ? "Deposit" : titled === "Untitled" && kind === "payment" ? "Payment" : titled;

  return {
    kind,
    title,
    memberId: member?.id ?? null,
    memberName: member?.displayName ?? null,
    date,
    hour: time?.hour ?? null,
    minute: time?.minute ?? null,
    startsAt,
    amountCents,
    rrule,
    repeatLabel,
  };
}

export function describeQuickAdd(parsed: ParsedQuickAdd): string {
  const kindLabel = parsed.kind === "list_item" ? "List"
    : parsed.kind === "bill" ? "Bill"
    : parsed.kind === "deposit" ? "Deposit"
    : parsed.kind === "payment" ? "Payment"
    : parsed.kind === "event" ? "Event"
    : parsed.kind === "note" ? "Note"
    : "Task";
  const parts = [kindLabel, parsed.title];
  if (parsed.date) {
    const clock = parsed.hour == null
      ? ""
      : `${parsed.hour % 12 || 12}:${String(parsed.minute ?? 0).padStart(2, "0")} ${parsed.hour >= 12 ? "PM" : "AM"}`;
    const [year, month, day] = parsed.date.split("-").map(Number);
    const stamp = new Date(Date.UTC(year!, month! - 1, day!, 12));
    const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(stamp);
    parts.push(clock ? `${weekday}, ${clock}` : weekday);
  }
  if (parsed.repeatLabel && !parts.some((part) => part.toLowerCase().includes(parsed.repeatLabel!.toLowerCase()))) parts.push(parsed.repeatLabel);
  if (parsed.amountCents != null) {
    const dollars = Math.floor(parsed.amountCents / 100);
    const cents = parsed.amountCents % 100;
    parts.push(cents ? `$${dollars}.${String(cents).padStart(2, "0")}` : `$${dollars.toLocaleString("en-US")}`);
  }
  if (parsed.memberName) parts.push(parsed.memberName);
  return parts.join(" · ");
}
