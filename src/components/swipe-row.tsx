"use client";

import { useRef, useState } from "react";

export function SwipeRow({
  leading,
  title,
  detail,
  trail,
  actions,
  testId,
  editId,
  onEdit,
}: {
  leading?: React.ReactNode;
  title: string;
  detail?: React.ReactNode;
  trail?: React.ReactNode;
  actions: React.ReactNode;
  testId?: string;
  editId?: string;
  onEdit?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(false);
  const startX = useRef(0);

  function reveal(next: boolean) {
    setOpen(next);
    if (!next) setArmed(false);
  }

  return (
    <div
      className={open ? "swipe open" : "swipe"}
      data-testid={testId}
      onPointerDown={(event) => {
        startX.current = event.clientX;
      }}
      onPointerUp={(event) => {
        const delta = startX.current - event.clientX;
        if (delta > 56) reveal(true);
        else if (delta < -24) reveal(false);
      }}
    >
      <div className="swipe-face group-row">
        {leading}
        <button className="row-open" type="button" {...(editId ? { popoverTarget: editId } : { onClick: () => (onEdit ? onEdit() : reveal(true)) })}>
          <strong>{title}</strong>
          {detail ? <span className="meta">{detail}</span> : null}
        </button>
        {trail ? <span className="trail nums">{trail}</span> : null}
      </div>
      {open ? (
        <div className="swipe-actions">
          {armed ? (
            actions
          ) : (
            <button className="swipe-delete" type="button" onClick={() => setArmed(true)}>
              Delete
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
