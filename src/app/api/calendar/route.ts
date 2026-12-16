import { requireContext } from "@/lib/session";
import { loadEvents } from "@/lib/domain";
import { validDay } from "@/lib/calendar";
import { localDate } from "@/lib/time";
import { eventsToIcs } from "@/lib/ics";

export async function GET(request: Request) {
  const ctx = await requireContext();
  const month = new URL(request.url).searchParams.get("month");
  if (!month || !validDay(month+"-01")) return new Response("Invalid month",{status:400});
  const zone = ctx.household.time_zone;
  const events = await loadEvents(ctx,month+"-15");
  const snapshot = events.filter(e => (e.startsAt ? localDate(new Date(e.startsAt),zone) : e.startDate)?.startsWith(month))
    .map(e=>({...e, id:e.eventId+"-"+(e.originalStart ?? "single"),rrule:null,timeZone:zone}));
  return new Response(eventsToIcs(snapshot), { headers:{
    "Content-Type":"text/calendar; charset=utf-8",
    "Content-Disposition":'attachment; filename="Taylor-HQ-'+month+'.ics"',
    "Cache-Control":"private, no-store"
  }});
}
