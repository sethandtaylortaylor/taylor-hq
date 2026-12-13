import Link from "next/link";
import { requireContext } from "@/lib/session";
import { loadDomain } from "@/lib/domain";
import { Empty } from "@/components/bits";

export default async function FamilyPage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  return (
    <>
      <h1>Family</h1>
      <section className="card">
        <p className="eyebrow">Lists</p>
        {domain.lists.length === 0 ? <Empty title="Nothing on the list. Add what you need and it shows up for both of you." action={<Link className="primary tap" href="/family">Add from +</Link>} /> : null}
        {domain.lists.map((list) => (
          <Link key={list.id} className="link-row" href={`/family/lists/${list.id}`}>{list.name}{list.store_name ? ` · ${list.store_name}` : ""}</Link>
        ))}
      </section>
      <section className="card">
        <Link className="link-row" href="/family/inbox">Inbox</Link>
        <Link className="link-row" href="/family/profiles">Profiles</Link>
        <Link className="link-row" href="/today">Chores</Link>
      </section>
    </>
  );
}
