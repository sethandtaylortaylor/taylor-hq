function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function addDaysYmd(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + days, 12));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function nextWeekday(today: string, weekday: number): string {
  const [year, month, day] = today.split("-").map(Number);
  const current = new Date(Date.UTC(year!, month! - 1, day!, 12)).getUTCDay();
  const delta = (weekday - current + 7) % 7;
  return addDaysYmd(today, delta);
}

export type PaySchedule = "once" | "weekly" | "biweekly" | "twice" | "monthly";

export function billRrule(repeat: string): string | null {
  if (repeat === "weekly") return "FREQ=WEEKLY";
  if (repeat === "biweekly") return "FREQ=WEEKLY;INTERVAL=2";
  if (repeat === "quarterly") return "FREQ=MONTHLY;INTERVAL=3";
  if (repeat === "yearly") return "FREQ=YEARLY";
  if (repeat === "once") return null;
  return "FREQ=MONTHLY";
}

export function repeatFromRrule(rrule: string | null | undefined): string {
  if (!rrule) return "once";
  if (rrule.includes("WEEKLY") && rrule.includes("INTERVAL=2")) return "biweekly";
  if (rrule.includes("MONTHLY") && rrule.includes("INTERVAL=3")) return "quarterly";
  if (rrule.includes("YEARLY")) return "yearly";
  if (rrule.includes("WEEKLY")) return "weekly";
  if (rrule.includes("MONTHLY")) return "monthly";
  return "once";
}

export function scheduleRrule(schedule: PaySchedule): string {
  if (schedule === "once") return "FREQ=ONCE";
  if (schedule === "weekly") return "FREQ=WEEKLY";
  if (schedule === "biweekly") return "FREQ=WEEKLY;INTERVAL=2";
  if (schedule === "twice") return "FREQ=MONTHLY;BYMONTHDAY=1,15";
  return "FREQ=MONTHLY";
}

/** Next date in a stored paycheck rule. `FREQ=ONCE` does not repeat. */
export function stepPayDate(date: string, rrule: string): string | null {
  if (!rrule || rrule === "FREQ=ONCE") return null;
  if (rrule.includes("FREQ=WEEKLY")) {
    const interval = Number(/INTERVAL=(\d+)/.exec(rrule)?.[1] ?? "1");
    return addDaysYmd(date, 7 * (Number.isFinite(interval) && interval > 0 ? interval : 1));
  }
  if (rrule.includes("BYMONTHDAY")) return addDaysYmd(date, 15);
  if (rrule.includes("FREQ=MONTHLY")) {
    const interval = Math.max(1, Number(/INTERVAL=(\d+)/.exec(rrule)?.[1] ?? "1") || 1);
    const [year, month, day] = date.split("-").map(Number);
    const next = new Date(Date.UTC(year!, month! - 1 + interval, 1, 12));
    const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    const clamped = Math.min(day!, last);
    return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(clamped)}`;
  }
  if (rrule.includes("FREQ=YEARLY")) {
    const [year, month, day] = date.split("-").map(Number);
    return `${year! + 1}-${pad(month!)}-${pad(day!)}`;
  }
  return null;
}

export function expandPayDates(start: string, schedule: PaySchedule, count = 8): string[] {
  if(schedule === "once") return [start];
  const dates = [start];
  let cursor = start;
  for (let index = 1; index < count; index += 1) {
    if (schedule === "weekly") cursor = addDaysYmd(cursor, 7);
    else if (schedule === "biweekly") cursor = addDaysYmd(cursor, 14);
    else if (schedule === "twice") cursor = addDaysYmd(cursor, 15);
    else {
      const [year, month, day] = cursor.split("-").map(Number);
      const date = new Date(Date.UTC(year!, month!, day!, 12));
      cursor = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }
    dates.push(cursor);
  }
  return dates;
}

/** Who has the chore this week. `ids` is the rotation order. Week 0 is `start`. */
export function rotationAssignee(ids: string[], start: string, on: string): string {
  if (ids.length === 0) return "";
  const [sy, sm, sd] = start.split("-").map(Number);
  const [oy, om, od] = on.split("-").map(Number);
  const startMs = Date.UTC(sy!, sm! - 1, sd!);
  const onMs = Date.UTC(oy!, om! - 1, od!);
  const weeks = Math.floor((onMs - startMs) / (7 * 86_400_000));
  const index = ((weeks % ids.length) + ids.length) % ids.length;
  return ids[index] ?? ids[0]!;
}
