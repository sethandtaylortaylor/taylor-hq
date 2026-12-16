import Link from "next/link";
import { ListScreen } from "@/components/list-screen";
import { loadDomain } from "@/lib/domain";
import { requireContext } from "@/lib/session";

export default async function ListPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ shop?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const list = domain.lists.find((item) => item.id === id);
  if (!list) {
    return (
      <>
        <h1>List</h1>
        <p data-testid="empty">That list is not here.</p>
        <Link href="/family/lists">Back to lists</Link>
      </>
    );
  }
  const items = domain.items.filter((item) => item.list_id === id);
  const openNames = new Set(items.filter((item) => !item.checked_at).map((item) => item.name.toLowerCase()));
  const suggestions = domain.catalog.filter((item) => item.purchase_count > 0 && !openNames.has(item.display_name.toLowerCase()) && !openNames.has(item.name_key));
  return (
    <>
      <ListScreen
        listId={list.id}
        listName={list.name}
        householdId={ctx.household.id}
        me={ctx.member.id}
        shop={query.shop === "1"}
        initialItems={items}
        people={ctx.members.map((member) => ({ id: member.id, display_name: member.display_name }))}
        suggestions={suggestions.map((item) => ({ display_name: item.display_name, aisle: item.aisle }))}
      />
      <p><Link href="/family/lists">Back</Link></p>
    </>
  );
}
