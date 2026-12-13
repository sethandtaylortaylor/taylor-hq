import { saveMember } from "@/app/actions";
import { Avatar } from "@/components/bits";
import { requireContext } from "@/lib/session";

const colors = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"] as const;

export default async function ProfilesPage() {
  const ctx = await requireContext();
  return (
    <>
      <h1>Profiles</h1>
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
            <label className="field"><span>Color</span>
              <select name="color" defaultValue={colors.includes(member.color_key as (typeof colors)[number]) ? member.color_key : "seth"} aria-label={`${member.display_name} color`}>
                {colors.map((color) => <option key={color} value={color}>{color}</option>)}
              </select>
            </label>
            <label className="field"><span>Birthday</span><input name="birthdate" type="date" defaultValue={member.birthdate ?? ""} aria-label={`${member.display_name} birthday`} /></label>
            <label className="field"><span>Notes</span><textarea name="notes" defaultValue={member.notes ?? ""} aria-label={`${member.display_name} notes`} /></label>
            <button className="primary" type="submit">Save {member.display_name}</button>
          </form>
        </article>
      ))}
    </>
  );
}
