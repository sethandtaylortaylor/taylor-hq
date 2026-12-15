export function formatCents(cents: number, options?: { dropZeroCents?: boolean }): string {
  const negative = cents < 0;
  const absolute = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const body =
    remainder === 0 && options?.dropZeroCents
      ? `$${dollars.toLocaleString("en-US")}`
      : `$${dollars.toLocaleString("en-US")}.${String(remainder).padStart(2, "0")}`;
  return negative ? `−${body}` : body;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [year, month, day] = ymd.split("-").map(Number);
  return { year: year!, month: month!, day: day! };
}

function utcNoon(ymd: string): Date {
  const { year, month, day } = parseYmd(ymd);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function addDays(ymd: string, days: number): string {
  const date = utcNoon(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Weekday date such as "Tue, Dec 15". Never a raw ISO string. */
export function weekdayDate(ymd: string): string {
  const { month, day } = parseYmd(ymd);
  const date = utcNoon(ymd);
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[month - 1]} ${day}`;
}

/** Today, Tomorrow, or a weekday date. `today` is a YYYY-MM-DD in the household zone. */
export function friendlyDate(ymd: string, today?: string): string {
  if (today && ymd === today) return "Today";
  if (today && ymd === addDays(today, 1)) return "Tomorrow";
  return weekdayDate(ymd);
}

export function friendlyPayday(ymd: string | null): string {
  if (!ymd) return "Payday not set";
  return `Payday ${weekdayDate(ymd)}`;
}

export function friendlyDayTitle(ymd: string): { title: string; subtitle: string } {
  const date = utcNoon(ymd);
  return {
    title: new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date),
    subtitle: new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(date),
  };
}

export function weekdayLetter(ymd: string): string {
  return WEEKDAYS[utcNoon(ymd).getUTCDay()]!.slice(0, 1);
}

export function monthDayNumber(ymd: string): string {
  return String(parseYmd(ymd).day);
}

export function friendlyTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date);
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  const word = count === 1 ? singular : (pluralForm ?? `${singular}s`);
  return `${count} ${word}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join("") || "?";
}
