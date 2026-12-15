import { convertInbox } from "@/app/actions";
import { ScreenHeader } from "@/components/screen-header";
import { Empty } from "@/components/bits";
import { loadDomain } from "@/lib/domain";
import { requireContext } from "@/lib/session";

export default async function InboxPage() {
  const ctx = await requireContext();
  const domain = await loadDomain(ctx);
  const open = domain.inbox.filter((item) => !item.processed_at);
  return (
    <>
      <ScreenHeader eyebrow="Notes to sort" title="Inbox" />
      {open.length === 0 ? <Empty title="The inbox is clear. Capture a note from the plus button." /> : null}
      {open.map((item) => (
        <article key={item.id} className="card">
          <p>{item.body}</p>
          <div className="chip-row">
            {(["task", "event", "list_item"] as const).map((kind) => (
              <form key={kind} action={convertInbox}>
                <input type="hidden" name="id" value={item.id} />
                <button className="chip" type="submit" name="kind" value={kind}>Make a {kind === "list_item" ? "list item" : kind}</button>
              </form>
            ))}
          </div>
        </article>
      ))}
      <h2>Recent</h2>
      {domain.activity.length === 0 ? <Empty title="Updates from both of you will land here." /> : null}
      <ul>{domain.activity.map((entry) => <li key={entry.id}>{entry.summary}</li>)}</ul>
    </>
  );
}
