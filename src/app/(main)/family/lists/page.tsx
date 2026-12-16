import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Empty } from "@/components/bits";
import { ScreenHeader } from "@/components/screen-header";
import { loadDomain } from "@/lib/domain";
import { requireContext } from "@/lib/session";
import { plural } from "@/lib/format";

export default async function Lists() {
  const domain = await loadDomain(await requireContext());
  return <>
    <ScreenHeader eyebrow="Shared with family" title="Lists" />
    <Link className="short-link" href="/family/meals">Plan meals and groceries <ChevronRight size={18}/></Link>
      
      {domain.lists.length === 0 ? <Empty title="Nothing on the list. Add what you need and it shows up for both of you." action={<button className="primary" popoverTarget="quick-add">Quick add</button>} /> : (
        <div className="group">
          {domain.lists.map((list) => {
            const rows = domain.items.filter((item) => item.list_id === list.id);
            const checked = rows.filter((item) => item.checked_at).length;
            return (
              <Link key={list.id} className="group-row" href={`/family/lists/${list.id}`}>
                <span className="dot" data-member="taylor" />
                <div>
                  <strong>{list.name}</strong>
                  <p className="meta">{plural(rows.length - checked, "item")} left · {checked} checked</p>
                </div>
                <ChevronRight size={18} aria-hidden />
              </Link>
            );
          })}
        </div>
      )}
    <Link className="short-link" href="/today#chores">Today’s chores <ChevronRight size={18}/></Link>
  </>;
}
