import Link from "next/link";
import { saveSetupChores, saveSetupFamily, saveSetupList, saveSetupPay, saveSetupRhythm, skipSetup } from "@/app/setup/actions";
import { BillSetup } from "@/components/bill-setup";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";
import { requireContext } from "@/lib/session";
import { localDate } from "@/lib/time";

const STEPS = [
  { id: "family", label: "Family" },
  { id: "pay", label: "Pay" },
  { id: "bills", label: "Bills" },
  { id: "rhythm", label: "Week" },
  { id: "chores", label: "Chores" },
  { id: "list", label: "List" },
] as const;

const COLORS = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"] as const;
const COLOR_OPTIONS = COLORS.map((color) => ({ value: color, label: color.charAt(0).toUpperCase() + color.slice(1) }));
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, index) => ({ value: String(index), label: day }));

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ step?: string; error?: string }> }) {
  const query = await searchParams;
  const step = STEPS.some((item) => item.id === query.step) ? query.step! : "family";
  const index = STEPS.findIndex((item) => item.id === step);
  const ctx = await requireContext();
  const following = STEPS[index + 1]?.id;
  const today = localDate(new Date(), ctx.household.time_zone);

  return (
    <main className="auth setup">
      <p className="eyebrow">Set up Taylor HQ</p>
      <h1>{STEPS[index]?.label}</h1>
      <p className="meta">Step {index + 1} of {STEPS.length}. About five minutes. Church, school, and practice belong on the week. Skip setup when you want to come back from Profile.</p>
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={index + 1} aria-label="Setup progress">
        <span style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} />
      </div>
      {query.error ? <p className="banner error" role="status">{query.error}</p> : null}
      {step === "family" ? <FamilyStep members={ctx.members} /> : null}
      {step === "pay" ? <PayStep members={ctx.members} today={today} /> : null}
      {step === "bills" ? <BillSetup today={today} /> : null}
      {step === "rhythm" ? <RhythmStep members={ctx.members} /> : null}
      {step === "chores" ? <ChoreStep members={ctx.members} /> : null}
      {step === "list" ? <ListStep /> : null}
      <p>{following ? <Link href={`/setup?step=${following}`}>Skip this step</Link> : null}</p>
      <form action={skipSetup}><button className="ghost" type="submit">Skip setup</button></form>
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
          <ChoiceField name="existing_color" label={`${member.display_name} color`} defaultValue={member.color_key} options={COLOR_OPTIONS} />
          <p className="meta">{member.role === "child" ? "Kid" : "Adult"}{member.role === "adult" ? "" : " · no login"}</p>
        </fieldset>
      ))}
      <p className="group-label">Add someone</p>
      {[0, 1, 2].map((slot) => (
        <fieldset key={slot} className="card">
          <label className="field"><span>Name</span><input name="new_name" aria-label={`New person ${slot + 1}`} /></label>
          <ChoiceField name="new_role" label={`New person ${slot + 1} role`} defaultValue="child" options={[{ value: "adult", label: "Adult" }, { value: "child", label: "Kid" }]} />
          <ChoiceField name="new_color" label={`New person ${slot + 1} color`} defaultValue="taylor" options={COLOR_OPTIONS} />
        </fieldset>
      ))}
      <button className="primary" type="submit">Save family</button>
    </form>
  );
}

function PayStep({ members, today }: { members: { id: string; display_name: string; role: string }[]; today: string }) {
  const adults = members.filter((member) => member.role === "adult");
  return (
    <form action={saveSetupPay}>
      <fieldset className="card">
        <p className="eyebrow">Checking</p>
        <MoneyField name="opening" label="Starting balance" placeholder="0.00" />
        <DateField name="opening_on" label="Starting balance date" today={today} />
      </fieldset>
      {(["a", "b"] as const).map((slot, index) => (
        <fieldset key={slot} className="card">
          <p className="eyebrow">Paycheck {index + 1}</p>
          <label className="field"><span>Name</span><input name={`name_${slot}`} placeholder="Paycheck name" aria-label={`Paycheck ${index + 1} name`} /></label>
          <ChoiceField name={`earner_${slot}`} label={`Paycheck ${index + 1} earner`} defaultValue={adults[index]?.id ?? ""} options={[{ value: "", label: "Household" }, ...adults.map((member) => ({ value: member.id, label: member.display_name }))]} />
          <MoneyField name={`amount_${slot}`} label={`Paycheck ${index + 1} amount`} placeholder="0.00" />
          <ChoiceField name={`schedule_${slot}`} label={`Paycheck ${index + 1} schedule`} defaultValue="biweekly" options={[{ value: "weekly", label: "Weekly" }, { value: "biweekly", label: "Every 2 weeks" }, { value: "twice", label: "Twice a month" }, { value: "monthly", label: "Monthly" }]} />
          <DateField name={`next_${slot}`} label={`Paycheck ${index + 1} next payday`} today={today} />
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
          <label className="field"><span>Event</span><input name="event_title" placeholder="Weekly event" aria-label={`Event ${slot + 1} title`} /></label>
          <ChoiceField name="event_person" label={`Event ${slot + 1} person`} defaultValue="" options={[{ value: "", label: "Household" }, ...members.map((member) => ({ value: member.id, label: member.display_name }))]} />
          <ChoiceField name="event_day" label={`Event ${slot + 1} day`} defaultValue={slot === 0 ? "0" : "2"} options={DAYS} />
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
      <label className="field"><span>Chore</span><input name="chore_title" placeholder="Chore name" aria-label="Chore title" /></label>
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
