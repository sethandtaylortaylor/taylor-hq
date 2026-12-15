import Link from "next/link";
import { Cake, ChevronRight, Heart, ListChecks, ShoppingCart, Utensils } from "lucide-react";
import { addAllowance } from "@/app/family/actions";
import { retireMember, saveMemberDetails } from "@/app/setup/actions";
import { requireContext } from "@/lib/session";
import { loadDomain } from "@/lib/domain";
import { Avatar, Empty } from "@/components/bits";
import { ChoiceField, DateField, MoneyField } from "@/components/fields";
import { ScreenHeader } from "@/components/screen-header";
import { plural } from "@/lib/format";
import { localDate } from "@/lib/time";

function yearsOld(birthdate: string, today: string): string {
  const born = new Date(`${birthdate}T12:00:00Z`);
  const now = new Date(`${today}T12:00:00Z`);
  let years = now.getUTCFullYear() - born.getUTCFullYear();
  const before = now.getUTCMonth() < born.getUTCMonth() || (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate());
  if (before) years -= 1;
  return plural(years, "year");
}

export default async function FamilyPage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const today = localDate(new Date(), ctx.household.time_zone);
  const colors = ["seth", "taylor", "zayn", "judah", "maizy", "mclaren"].map((color) => ({ value: color, label: color.charAt(0).toUpperCase() + color.slice(1) }));
  return (
    <>
      <ScreenHeader eyebrow="Household" title="Family" />
      <div className="group">
        <Link className="group-row" href="/family/meals"><Utensils size={20} aria-hidden /><div><strong>Meal plan</strong><p className="meta">Dinners and the grocery list</p></div><ChevronRight size={18} aria-hidden /></Link>
        <Link className="group-row" href="/family/prayer"><Heart size={20} aria-hidden /><div><strong>Prayer</strong><p className="meta">Requests and answered prayers</p></div><ChevronRight size={18} aria-hidden /></Link>
        <Link className="group-row" href="/today"><ListChecks size={20} aria-hidden /><div><strong>Chores</strong><p className="meta">Whose turn it is this week</p></div><ChevronRight size={18} aria-hidden /></Link>
        <Link className="group-row" href="#lists"><ShoppingCart size={20} aria-hidden /><div><strong>Lists</strong><p className="meta">{plural(domain.lists.length, "list")}</p></div><ChevronRight size={18} aria-hidden /></Link>
        <Link className="group-row" href="#members"><Cake size={20} aria-hidden /><div><strong>Birthdays</strong><p className="meta">People and ages</p></div><ChevronRight size={18} aria-hidden /></Link>
      </div>
      <p className="group-label" id="lists">Lists</p>
      {domain.lists.length === 0 ? <Empty title="Nothing on the list. Add what you need and it shows up for both of you." action={<Link className="primary tap" href="/family">Add from +</Link>} /> : (
        <div className="group">
          {domain.lists.map((list) => {
            const rows = domain.items.filter((item) => item.list_id === list.id);
            const checked = rows.filter((item) => item.checked_at).length;
            return (
              <Link key={list.id} className="group-row" href={`/family/lists/${list.id}`}>
                <span className="dot" data-member="taylor" />
                <div>
                  <strong>{list.name}</strong>
                  <p className="meta">{plural(rows.length, "item")} · {checked} checked</p>
                </div>
                <ChevronRight size={18} aria-hidden />
              </Link>
            );
          })}
        </div>
      )}
      <p className="group-label" id="members">Members</p>
      <div className="group">
        {ctx.members.map((member) => (
          <div key={member.id}>
            <details className="editor">
            <summary>
              <span className="group-row">
              <Avatar name={member.display_name} color={member.color_key} size={36} />
              <div>
                <strong>{member.display_name}</strong>
                <p className="meta">{member.role === "child" ? "Child" : "Parent"}{member.birthdate ? ` · ${yearsOld(member.birthdate, today)}` : ""}</p>
              </div>
              </span>
            </summary>
            <div className="group-pad">
              <p className="eyebrow">Person</p>
              <form action={saveMemberDetails}>
                <input type="hidden" name="member_id" value={member.id} />
                <label className="field"><span>Name</span><input name="name" defaultValue={member.display_name} aria-label={`Edit ${member.display_name}`} required /></label>
                <ChoiceField name="color" label={`${member.display_name} color`} defaultValue={member.color_key} options={colors} />
                <DateField name="birthdate" label={`${member.display_name} birthday`} defaultValue={member.birthdate ?? ""} today={today} />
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
      <p className="group-label">Allowance</p>
      <form action={addAllowance} className="card">
        <ChoiceField name="member" label="Allowance kid" defaultValue={ctx.members.find((member) => member.role === "child")?.id ?? ""} options={ctx.members.filter((member) => member.role === "child").map((member) => ({ value: member.id, label: member.display_name }))} />
        <MoneyField name="amount" label="Allowance amount" />
        <button className="primary" type="submit" name="direction" value="earned">Add to allowance</button>
      </form>
      <p className="group-label">Also</p>
      <div className="group">
        <Link className="group-row" href="/family/inbox"><div><strong>Inbox</strong></div></Link>
        <Link className="group-row" href="/today"><div><strong>Chores</strong></div></Link>
      </div>
    </>
  );
}