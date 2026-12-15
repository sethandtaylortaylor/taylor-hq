"use client";

import { useState } from "react";
import { ScreenHeader } from "@/components/screen-header";

export function HomeFrame({ eyebrow, title, showEdit = true, children }: { eyebrow: string; title: string; showEdit?: boolean; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className={editing ? "editing" : undefined}>
      <ScreenHeader
        eyebrow={eyebrow}
        title={title}
        trailing={showEdit ? (
          <button className="ghost edit-toggle" type="button" onClick={() => setEditing((value) => !value)} aria-pressed={editing}>
            {editing ? "Done" : "Edit"}
          </button>
        ) : null}
      />
      {children}
    </div>
  );
}
