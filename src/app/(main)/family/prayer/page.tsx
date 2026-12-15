import { addPrayer, answerPrayer } from "@/app/family/actions";
import { ScreenHeader } from "@/components/screen-header";
import { friendlyDate } from "@/lib/format";
import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

export default async function PrayerPage() {
  const ctx = await requireContext();
  const today = localDate(new Date(), ctx.household.time_zone);
  const supabase = await createClient();
  const { data } = await supabase.from("prayer_requests").select("id, body, requested_on, answered_at").eq("household_id", ctx.household.id).order("requested_on", { ascending: false });
  const rows = data ?? [];
  return (
    <>
      <ScreenHeader eyebrow="Requests and answered prayers" title="Prayer" />
      <form action={addPrayer} className="card">
        <label className="field"><span>Request</span><input name="body" required placeholder="Safe travel" aria-label="Prayer request" /></label>
        <button className="primary" type="submit">Add request</button>
      </form>
      <div className="group">
        {rows.length === 0 ? <p className="group-pad meta">Nothing written down yet.</p> : rows.map((row) => (
          <div key={row.id} className="group-row">
            <div>
              <strong>{row.body}</strong>
              <p className="meta">{friendlyDate(row.requested_on as string, today)}{row.answered_at ? " · Answered" : ""}</p>
            </div>
            {row.answered_at ? null : (
              <form action={answerPrayer}>
                <input type="hidden" name="id" value={row.id} />
                <button className="chip" type="submit">Mark answered</button>
              </form>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
