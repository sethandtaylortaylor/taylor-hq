export function validDay(day?: string): day is string {
  if (!day || !/^20\d\d-\d\d-\d\d$/.test(day)) return false;
  const d = new Date(day + "T12:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

export function shiftDate(day: string, view: string, n: number) {
  const d = new Date(day + "T12:00Z");
  if (view === "month") {
    const original = d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() + n, 1);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0)).getUTCDate();
    d.setUTCDate(Math.min(original,last));
  } else {
    d.setUTCDate(d.getUTCDate() + n * (view === "day" ? 1 : 7));
  }
  return d.toISOString().slice(0,10);
}
