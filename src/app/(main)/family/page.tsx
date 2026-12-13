import Link from "next/link";
import { retireMember, saveMemberDetails } from "@/app/setup/actions";
import { requireContext } from "@/lib/session";
import { loadDomain } from "@/lib/domain";
import { Avatar, Empty } from "@/components/bits";

export default async function FamilyPage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  return (
    <>
      <h1>Family</h1>
      <p className="group-label">Lists</p>
      {domain.lists.length === 0 ? <Empty title="Nothing on the list. Add what you need and it shows up for both of you." action={<Link className="primary tap" href="/family">Add from +</Link>} /> : (
        <div className="group">
          {domain.lists.map((list) => (
            <Link key={list.id} className="group-row" href={`/family/lists/${list.id}`}>
              <span className="dot" data-member="taylor" />
              <div>
                <strong>{list.name}</strong>
                {list.store_name ? <p className="meta">{list.store_name}</p> : null}
              </div>
            </Link>
          ))}
        </div>
      )}
      <p className="group-label">Members</p>
      <div className="group">
        {ctx.members.map((member) => (
          <div key={member.id}>
            <details className="editor">
            <summary>
              <span className="group-row">
              <Avatar name={member.display_name} color={member.color_key} size={36} />
              <div>
                <strong>{member.display_name}</strong>
                <p className="meta">{member.role === "child" ? "No login" : "Can sign in"}</p>
              </div>
              </span>
            </summary>
            <div className="group-pad">
              <p className="eyebrow">Person</p>
              <form action={saveMemberDetails}>
                <input type="hidden" name="member_id" value={member.id} />
                <label className="field"><span>Name</span><input name="name" defaultValue={member.display_name} aria-label={`Edit ${member.display_name}`} required /></label>
                <label className="field"><span>Color</span>
                  <select name="color" defaultValue={member.color_key} aria-label={`${member.display_name} color`}>
                    {["seth", "taylor", "zayn", "judah", "maizy", "mclaren"].map((color) => <option key={color} value={color}>{color}</option>)}
                  </select>
                </label>
                <label className="field"><span>Birthday</span><input name="birthdate" type="date" defaultValue={member.birthdate ?? ""} aria-label={`${member.display_name} birthday`} /></label>
                <button className="primary" type="submit">Save {member.display_name}</button>
              </form>
              {member.id !== ctx.member.id ? (
                <form action={retireMember}>
                  <input type="hidden" name="member_id" value={member.id} />
                  <button className="chip rose" type="submit">Delete {member.display_name}</button>
                </form>
              ) : null}
            </div>
            </details>
          </div>
        ))}
      </div>
      <p className="group-label">Also</p>
      <div className="group">
        <Link className="group-row" href="/family/inbox"><div><strong>Inbox</strong></div></Link>
        <Link className="group-row" href="/today"><div><strong>Chores</strong></div></Link>
      </div>
    </>
  );
}