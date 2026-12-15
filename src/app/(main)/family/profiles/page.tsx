import { saveMember } from "@/app/actions";
import { ScreenHeader } from "@/components/screen-header";
import { Avatar } from "@/components/bits";
import { ChoiceField, DateField } from "@/components/fields";
import { requireContext } from "@/lib/session";
import { localDate } from "@/lib/time";

const colors = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"] as const;

export default async function ProfilesPage() {
  const ctx = await requireContext();
  const today = localDate(new Date(), ctx.household.time_zone);
  const colorOptions = colors.map((color) => ({ value: color, label: color.charAt(0).toUpperCase() + color.slice(1) }));
  return (
    <>
      <ScreenHeader eyebrow="People" title="Profiles" />
      {ctx.members.map((member) => (
        <article key={member.id} className="card">
          <div className="row">
            <Avatar name={member.display_name} color={member.color_key} />
            <div>
              <h2>{member.display_name}</h2>
              <p className="meta">{member.role === "child" ? "No login" : "Can sign in"}</p>
            </div>
          </div>
          <form action={saveMember}>
            <input type="hidden" name="id" value={member.id} />
            <label className="field"><span>Name</span><input name="name" defaultValue={member.display_name} aria-label={`${member.display_name} name`} /></label>
            <ChoiceField name="color" label={`${member.display_name} color`} defaultValue={colors.includes(member.color_key as (typeof colors)[number]) ? member.color_key : "seth"} options={colorOptions} />
            <DateField name="birthdate" label={`${member.display_name} birthday`} defaultValue={member.birthdate ?? ""} today={today} />
            <label className="field"><span>Notes</span><textarea name="notes" defaultValue={member.notes ?? ""} aria-label={`${member.display_name} notes`} /></label>
            <button className="primary" type="submit">Save {member.display_name}</button>
          </form>
        </article>
      ))}
    </>
  );
}
