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

export function overlaps(items:{startsAt?:string|null;endsAt?:string|null;allDay?:boolean}[]){
 const marked=new Set<number>();
 items.forEach((a,i)=>{
  if(a.allDay||!a.startsAt||!a.endsAt)return;
  for(let j=0;j<i;j++){
   const b=items[j]!;
   if(!b.allDay&&b.startsAt&&b.endsAt&&Date.parse(a.startsAt)<Date.parse(b.endsAt)&&Date.parse(b.startsAt)<Date.parse(a.endsAt)){
    marked.add(i);marked.add(j);
   }
  }
 });
 return marked;
}

export function weekDates(ymd: string): string[] {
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

