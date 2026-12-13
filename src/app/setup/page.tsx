import Link from "next/link";
import { saveSetupChores, saveSetupFamily, saveSetupList, saveSetupPay, saveSetupRhythm } from "@/app/setup/actions";
import { BillSetup } from "@/components/bill-setup";
import { requireContext } from "@/lib/session";

const STEPS = [
  { id: "family", label: "Family" },
  { id: "pay", label: "Pay" },
  { id: "bills", label: "Bills" },
  { id: "rhythm", label: "Week" },
  { id: "chores", label: "Chores" },
  { id: "list", label: "List" },
] as const;

const COLORS = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"] as const;

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ step?: string; error?: string }> }) {
  const query = await searchParams;
  const step = STEPS.some((item) => item.id === query.step) ? query.step! : "family";
  const index = STEPS.findIndex((item) => item.id === step);
  const ctx = await requireContext();
  const following = STEPS[index + 1]?.id;

  return (
    <main className="auth setup">
      <p className="eyebrow">Set up Taylor HQ</p>
      <h1>{STEPS[index]?.label}</h1>
      <p className="meta">Step {index + 1} of {STEPS.length}. About five minutes. You can skip and come back from Profile.</p>
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={index + 1} aria-label="Setup progress">
        <span style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} />
      </div>
      {query.error ? <p className="banner error" role="status">{query.error}</p> : null}
      {step === "family" ? <FamilyStep members={ctx.members} /> : null}
      {step === "pay" ? <PayStep members={ctx.members} /> : null}
      {step === "bills" ? <BillSetup /> : null}
      {step === "rhythm" ? <RhythmStep members={ctx.members} /> : null}
      {step === "chores" ? <ChoreStep members={ctx.members} /> : null}
      {step === "list" ? <ListStep /> : null}
      <p>{following ? <Link href={`/setup?step=${following}`}>Skip this step</Link> : <Link href="/">Finish later</Link>}</p>
    </main>
  );
}

function FamilyStep({ members }: { members: { id: string; display_name: string; color_key: string; role: string }[] }) {
  return (
    <form action={saveSetupFamily}>
      {members.map((member) => (
        <fieldset key={member.id} className="card">
          <input type="hidden" name="existing_id" value={member.id} />
          <label className="field"><span>Name</span><input name="existing_name" defaultValue={member.display_name} aria-label={`${member.display_name} name`} required /></label>
          <label className="field"><span>Color</span>
            <select name="existing_color" defaultValue={member.color_key} aria-label={`${member.display_name} color`}>
              {COLORS.map((color) => <option key={color} value={color}>{color}</option>)}
            </select>
          </label>
          <p className="meta">{member.role === "child" ? "Kid" : "Adult"}{member.role === "adult" ? "" : " · no login"}</p>
        </fieldset>
      ))}
      <p className="group-label">Add someone</p>
      {[0, 1, 2].map((slot) => (
        <fieldset key={slot} className="card">
          <label className="field"><span>Name</span><input name="new_name" aria-label={`New person ${slot + 1}`} /></label>
          <label className="field"><span>Role</span>
            <select name="new_role" aria-label={`New person ${slot + 1} role`} defaultValue="child">
              <option value="adult">Adult</option>
              <option value="child">Kid</option>
            </select>
          </label>
          <label className="field"><span>Color</span>
            <select name="new_color" aria-label={`New person ${slot + 1} color`} defaultValue="taylor">
              {COLORS.map((color) => <option key={color} value={color}>{color}</option>)}
            </select>
          </label>
        </fieldset>
      ))}
      <button className="primary" type="submit">Save family</button>
    </form>
  );
}

function PayStep({ members }: { members: { id: string; display_name: string; role: string }[] }) {
  const adults = members.filter((member) => member.role === "adult");
  return (
    <form action={saveSetupPay}>
      <fieldset className="card">
        <p className="eyebrow">Checking</p>
        <label className="field"><span>Starting balance</span><input name="opening" inputMode="decimal" placeholder="1000" aria-label="Starting balance" /></label>
        <label className="field"><span>As of</span><input name="opening_on" type="date" aria-label="Starting balance date" /></label>
      </fieldset>
      {(["a", "b"] as const).map((slot, index) => (
        <fieldset key={slot} className="card">
          <p className="eyebrow">Paycheck {index + 1}</p>
          <label className="field"><span>Name</span><input name={`name_${slot}`} placeholder={index === 0 ? "Alex payday" : "Blake payday"} aria-label={`Paycheck ${index + 1} name`} /></label>
          <label className="field"><span>Who earns it</span>
            <select name={`earner_${slot}`} aria-label={`Paycheck ${index + 1} earner`} defaultValue={adults[index]?.id ?? ""}>
              <option value="">Household</option>
              {adults.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}
            </select>
          </label>
          <label className="field"><span>Amount</span><input name={`amount_${slot}`} inputMode="decimal" placeholder="2000" aria-label={`Paycheck ${index + 1} amount`} /></label>
          <label className="field"><span>Schedule</span>
            <select name={`schedule_${slot}`} aria-label={`Paycheck ${index + 1} schedule`} defaultValue="biweekly">
              <option value="weekly">Weekly</option>
              <option value="biweekly">Every 2 weeks</option>
              <option value="twice">Twice a month</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <label className="field"><span>Next payday</span><input name={`next_${slot}`} type="date" aria-label={`Paycheck ${index + 1} next payday`} /></label>
        </fieldset>
      ))}
      <button className="primary" type="submit">Save paychecks</button>
    </form>
  );
}

function RhythmStep({ members }: { members: { id: string; display_name: string }[] }) {
  return (
    <form action={saveSetupRhythm}>
      {[0, 1].map((slot) => (
        <fieldset key={slot} className="card">
          <label className="field"><span>Event</span><input name="event_title" placeholder={slot === 0 ? "Sunday service" : "Soccer practice"} aria-label={`Event ${slot + 1} title`} /></label>
          <label className="field"><span>Person</span>
            <select name="event_person" aria-label={`Event ${slot + 1} person`}>
              <option value="">Household</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}
            </select>
          </label>
          <label className="field"><span>Day</span>
            <select name="event_day" aria-label={`Event ${slot + 1} day`} defaultValue={slot === 0 ? "0" : "2"}>
              {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, index) => <option key={day} value={index}>{day}</option>)}
            </select>
          </label>
          <label className="field"><span>Time</span><input name="event_time" type="time" defaultValue={slot === 0 ? "10:00" : "17:30"} aria-label={`Event ${slot + 1} time`} /></label>
          <p className="meta">Repeats every week.</p>
        </fieldset>
      ))}
      <button className="primary" type="submit">Save the week</button>
    </form>
  );
}

function ChoreStep({ members }: { members: { id: string; display_name: string; role: string }[] }) {
  const kids = members.filter((member) => member.role === "child");
  return (
    <form action={saveSetupChores}>
      <label className="field"><span>Chore</span><input name="chore_title" placeholder="Dishes" aria-label="Chore title" /></label>
      <p className="meta">It rotates each week among the kids you check.</p>
      <div className="chip-row">
        {kids.map((kid) => (
          <label key={kid.id} className="chip"><input type="checkbox" name="chore_kid" value={kid.id} /> {kid.display_name}</label>
        ))}
      </div>
      <button className="primary" type="submit">Save chore</button>
    </form>
  );
}

function ListStep() {
  return (
    <form action={saveSetupList}>
      <label className="field"><span>Grocery list</span><input name="list_name" defaultValue="Groceries" aria-label="List name" /></label>
      <button className="primary" type="submit">Finish setup</button>
    </form>
  );
}
