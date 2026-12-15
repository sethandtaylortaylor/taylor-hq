import { restoreUndo } from "@/app/actions";

export function UndoToast({ raw }: { raw: string | null }) {
  if (!raw) return null;
  let label = "Removed";
  try {
    const data = JSON.parse(raw) as { kind?: string; name?: string };
    if (data.kind === "bill" && data.name) label = `${data.name} removed`;
    if (data.kind === "event") label = "Event removed";
  } catch {
    label = "Removed";
  }
  return (
    <form action={restoreUndo} className="undo" data-testid="undo-toast">
      <input type="hidden" name="payload" value={raw} />
      <span>{label}</span>
      <button className="chip" type="submit">Undo</button>
    </form>
  );
}
