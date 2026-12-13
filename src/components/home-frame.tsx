"use client";

import { useState } from "react";

export function HomeFrame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className={editing ? "editing" : undefined}>
      <div className="title-row">
        <div>
          <h1>{title}</h1>
          <p className="subtitle">{subtitle}</p>
        </div>
        <button className="ghost edit-toggle" type="button" onClick={() => setEditing((value) => !value)} aria-pressed={editing}>
          {editing ? "Done" : "Edit"}
        </button>
      </div>
      {children}
    </div>
  );
}
