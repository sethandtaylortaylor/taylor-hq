"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBrowser } from "@/lib/supabase/browser";
import { ScreenHeader } from "@/components/screen-header";

type Item = {
  id: string;
  name: string;
  quantity: number | null;
  aisle: string | null;
  added_by: string;
  checked_at: string | null;
  checked_by: string | null;
};
type Person = { id: string; display_name: string };
type Suggestion = { display_name: string; aisle: string | null };

export function ListScreen({
  listId,
  listName,
  householdId,
  me,
  shop,
  initialItems,
  people,
  suggestions,
}: {
  listId: string;
  listName: string;
  householdId: string;
  me: string;
  shop: boolean;
  initialItems: Item[];
  people: Person[];
  suggestions: Suggestion[];
}) {
  const [items, setItems] = useState(initialItems);
  const [toast, setToast] = useState<string | null>(null);
  const [name, setName] = useState("");
  const names = useMemo(() => new Map(people.map((person) => [person.id, person.display_name])), [people]);
  const channelRef = useRef<ReturnType<ReturnType<typeof createBrowser>["channel"]> | null>(null);

  useEffect(() => {
    function mergeItem(row: Item & { list_id?: string }) {
      if (!row?.id) return;
      if (row.list_id && row.list_id !== listId) return;
      setItems((current) => {
        const index = current.findIndex((item) => item.id === row.id);
        if (index === -1) return [...current, row];
        const next = current.slice();
        next[index] = { ...current[index], ...row };
        return next;
      });
    }

    const supabase = createBrowser();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    document.documentElement.dataset.listSync = "starting";
    void (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (cancelled) return;
      document.documentElement.dataset.listSync = sessionData.session ? "has-session" : "no-session";
      if (sessionData.session) await supabase.realtime.setAuth(sessionData.session.access_token);
      channel = supabase
        .channel(`household:${householdId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "list_items", filter: `household_id=eq.${householdId}` }, (payload) => {
          if (payload.eventType === "DELETE") return;
          mergeItem(payload.new as Item & { list_id?: string });
        })
        .on("broadcast", { event: "list_item" }, ({ payload }) => {
          mergeItem(payload as Item & { list_id?: string });
        })
        .subscribe((status) => {
          document.documentElement.dataset.listSync = status.toLowerCase();
        });
      channelRef.current = channel;
    })();
    return () => {
      cancelled = true;
      channelRef.current = null;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [householdId, listId]);

  async function add(itemName: string) {
    const trimmed = itemName.trim();
    if (!trimmed) return;
    const optimistic: Item = { id: `tmp-${trimmed}`, name: trimmed, quantity: 1, aisle: null, added_by: me, checked_at: null, checked_by: null };
    setItems((current) => [...current, optimistic]);
    const supabase = createBrowser();
    const { data, error } = await supabase
      .from("list_items")
      .insert({ list_id: listId, household_id: householdId, name: trimmed, added_by: me })
      .select("id, name, quantity, aisle, added_by, checked_at, checked_by")
      .single();
    if (error || !data) {
      setItems((current) => current.filter((item) => item.id !== optimistic.id));
      setToast("Couldn't save that. Nothing was changed.");
      return;
    }
    setItems((current) => current.map((item) => (item.id === optimistic.id ? data : item)));
    void channelRef.current?.send({ type: "broadcast", event: "list_item", payload: { ...data, list_id: listId } });
    setName("");
  }

  async function toggle(item: Item) {
    const previous = items;
    const checked = !item.checked_at;
    setItems((current) => current.map((row) => (row.id === item.id ? { ...row, checked_at: checked ? new Date().toISOString() : null, checked_by: checked ? me : null } : row)));
    const supabase = createBrowser();
    const { error } = await supabase.from("list_items").update({ checked_at: checked ? new Date().toISOString() : null, checked_by: checked ? me : null }).eq("id", item.id);
    if (error) {
      setItems(previous);
      setToast("Couldn't save that. Nothing was changed.");
      return;
    }
    const saved = { ...item, checked_at: checked ? new Date().toISOString() : null, checked_by: checked ? me : null, list_id: listId };
    void channelRef.current?.send({ type: "broadcast", event: "list_item", payload: saved });
    if (checked) {
      await supabase.from("item_catalog").upsert(
        { household_id: householdId, name_key: item.name.toLowerCase(), display_name: item.name, aisle: item.aisle, purchase_count: 1, last_purchased_at: new Date().toISOString() },
        { onConflict: "household_id,name_key" },
      );
    }
  }

  const open = items.filter((item) => !item.checked_at);
  const done = items.filter((item) => item.checked_at);

  return (
    <div className={shop ? "shop" : undefined}>
      <ScreenHeader eyebrow={shop ? "Shopping" : "List"} title={listName} />
      {toast ? <p className="banner error" role="status" data-testid="toast">{toast}</p> : null}
      <p><a className="chip" href={shop ? "?" : "?shop=1"}>{shop ? "Done shopping" : "Shopping mode"}</a></p>
      {open.length === 0 ? <p data-testid="empty">Nothing on the list. Add what you need and it shows up right away.</p> : (
        groupByAisle(open).map(([aisle, rows]) => (
        <div key={aisle}>
          <p className="group-label">{aisle}</p>
          <div className="group">
          {rows.map((item) => (
            <div key={item.id} className="group-row" data-testid="list-item">
              <CheckButton label={`Check ${item.name}`} onCheck={() => void toggle(item)} />
              <div>
                <strong>{item.name}</strong>
                <p className="meta">Added by {names.get(item.added_by) ?? "someone"}{item.aisle ? ` · ${item.aisle}` : ""}</p>
              </div>
            </div>
          ))}
          </div>
        </div>
        ))
      )}
      {done.length ? (
        <div className="group">
          {done.map((item) => (
            <div key={item.id} className="group-row" data-testid="list-item-checked">
              <button className="check on" type="button" aria-label={`Uncheck ${item.name}`} onClick={() => void toggle(item)} aria-pressed="true" />
              <div>
                <span>{item.name}</span>
                <p className="meta">Checked by {names.get(item.checked_by ?? "") ?? "someone"}</p>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {suggestions.length ? (
        <section>
          <p className="eyebrow">Usually buy</p>
          <div className="chip-row">
            {suggestions.map((item) => (
              <button key={item.display_name} className="chip" type="button" onClick={() => void add(item.display_name)}>{item.display_name}</button>
            ))}
          </div>
        </section>
      ) : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void add(name);
        }}
      >
        <label className="field">
          <span>Add an item</span>
          <input value={name} onChange={(event) => setName(event.target.value)} aria-label="New list item" />
        </label>
        <button className="primary" type="submit">Add item</button>
      </form>
    </div>
  );
}

function groupByAisle(items: Item[]): [string, Item[]][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const aisle = item.aisle || "Anything";
    const rows = groups.get(aisle) ?? [];
    rows.push(item);
    groups.set(aisle, rows);
  }
  return [...groups.entries()];
}

function CheckButton({ label, onCheck }: { label: string; onCheck: () => void }) {
  return <button className="check" type="button" aria-label={label} onClick={onCheck} />;
}
