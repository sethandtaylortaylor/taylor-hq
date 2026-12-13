"use client";

import { useMemo, useState } from "react";
import { quickAdd } from "@/app/actions";
import { describeQuickAdd, parseQuickAdd } from "@/lib/parser";

const REPEATS = [
  { value: "none", label: "Does not repeat" },
  { value: "FREQ=DAILY", label: "Daily" },
  { value: "FREQ=WEEKLY", label: "Weekly" },
  { value: "FREQ=WEEKLY;INTERVAL=2", label: "Every 2 weeks" },
  { value: "FREQ=MONTHLY", label: "Monthly" },
  { value: "FREQ=YEARLY", label: "Yearly" },
];

export function QuickAddForm({ members, timeZone }: { members: { id: string; display_name: string }[]; timeZone: string }) {
  const [text, setText] = useState("");
  const [repeat, setRepeat] = useState("none");
  const [person, setPerson] = useState("");
  const preview = useMemo(() => {
    if (!text.trim()) return "Type something like “every Tue 5:30 practice @Judah”.";
    const parsed = parseQuickAdd(text, {
      now: new Date(),
      timeZone,
      members: members.map((member) => ({ id: member.id, displayName: member.display_name })),
    });
    if (!parsed.memberName && person) {
      const found = members.find((member) => member.id === person);
      if (found) parsed.memberName = found.display_name;
    }
    if (!parsed.repeatLabel && repeat !== "none") {
      parsed.repeatLabel = REPEATS.find((item) => item.value === repeat)?.label ?? null;
      parsed.rrule = repeat;
    }
    return describeQuickAdd(parsed);
  }, [text, repeat, person, members, timeZone]);

  return (
    <form action={quickAdd}>
      <label className="field">
        <span>Say it simply</span>
        <textarea name="text" required placeholder="every Tue 5:30 practice @Judah" aria-label="Quick add text" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <label className="field">
        <span>Repeat</span>
        <select name="repeat" aria-label="Repeat" value={repeat} onChange={(event) => setRepeat(event.target.value)}>
          {REPEATS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Person</span>
        <select name="person" aria-label="Person" value={person} onChange={(event) => setPerson(event.target.value)}>
          <option value="">Anyone</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}
        </select>
      </label>
      <p className="meta" data-testid="quick-preview">{preview}</p>
      <div className="chip-row">
        <button className="primary" type="submit">Add</button>
        <button className="chip" type="submit" name="kind" value="task">Task</button>
        <button className="chip" type="submit" name="kind" value="event">Event</button>
        <button className="chip" type="submit" name="kind" value="list_item">List item</button>
        <button className="chip" type="submit" name="kind" value="bill">Bill</button>
        <button className="chip" type="submit" name="kind" value="note">Note</button>
      </div>
    </form>
  );
}
