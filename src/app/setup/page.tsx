import Link from "next/link";
import { saveSetupFamily, saveSetupList, skipSetup } from "@/app/setup/actions";
import { BillSetup } from "@/components/bill-setup";
import { PayStep, RhythmStep, ChoreStep } from "@/components/setup-rows";
import { ChoiceField } from "@/components/fields";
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
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ step?: string; error?: string; return?:string }> }) {
  const query = await searchParams;
  const step = STEPS.some((item) => item.id === query.step) ? query.step! : "family";
  const index = STEPS.findIndex((item) => item.id === step);
  const ctx = await requireContext();
  const following = STEPS[index + 1]?.id;
  const today = localDate(new Date(), ctx.household.time_zone);

  if(query.return==="money" && step==="pay" && ctx.household.setup_completed_at) return (
    <main className="auth setup"><Link className="short-link" href="/money?view=paychecks">‹ Paychecks</Link>
    <h1>Add income</h1><PayStep members={ctx.members} today={today} standalone/></main>
  );
  return (
    <main className="auth setup">
      <p className="eyebrow">Set up Taylor HQ</p>
      <h1>{STEPS[index]?.label}</h1>
      <p className="meta">Step {index + 1} of {STEPS.length}. You can always add more later.</p>
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={index + 1} aria-label="Setup progress">
        <span style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} />
      </div>
      {query.error ? <p className="banner error" role="status">{query.error}</p> : null}
      {step === "family" ? <FamilyStep members={ctx.members} /> : null}
      {step === "pay" ? <PayStep members={ctx.members} today={today} /> : null}
      {step === "bills" ? <BillSetup today={today} /> : null}
      {step === "rhythm" ? <RhythmStep members={ctx.members} /> : null}
      {step === "chores" ? <ChoreStep today={today} members={ctx.members} /> : null}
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

function ListStep() {
  return (
    <form action={saveSetupList}>
      <label className="field"><span>Grocery list</span><input name="list_name" defaultValue="Groceries" aria-label="List name" /></label>
      <button className="primary" type="submit">Finish setup</button>
    </form>
  );
}
