"use client";

import { useMemo, useState } from "react";
import { quickAdd } from "@/app/actions";
import { ChoiceField } from "@/components/fields";
import { describeQuickAdd, parseQuickAdd } from "@/lib/parser";

const REPEATS = [
  { value: "none", label: "Does not repeat" },
  { value: "FREQ=DAILY", label: "Daily" },
  { value: "FREQ=WEEKLY", label: "Weekly" },
  { value: "FREQ=WEEKLY;INTERVAL=2", label: "Every 2 weeks" },
  { value: "FREQ=MONTHLY", label: "Monthly" },
  { value: "FREQ=YEARLY", label: "Yearly" },
];

export function QuickAddForm({ members, timeZone, plain = false }: { members: { id: string; display_name: string }[]; timeZone: string; plain?: boolean }) {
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
    <form action={quickAdd} className="type-instead">
      <label className="field">
        <span>Type it instead</span>
        <textarea name="text" required placeholder="every Tue 5:30 practice @Judah" aria-label="Quick add text" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {plain ? null : <ChoiceField name="repeat" label="Repeat" defaultValue={repeat} onValue={setRepeat} options={REPEATS} />}
      {plain ? null : <ChoiceField name="person" label="Person" defaultValue={person} onValue={setPerson} options={[{ value: "", label: "Anyone" }, ...members.map((member) => ({ value: member.id, label: member.display_name }))]} />}
      {text.trim() ? <p className="meta" data-testid="quick-preview">{preview}</p> : <p className="meta" data-testid="quick-preview" hidden>{preview}</p>}
      <button className="primary" type="submit">Add</button>
    </form>
  );
}
