"use client";

import { friendlyTime } from "@/lib/format";

export function ClientTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} className="nums">
      {friendlyTime(new Date(iso))}
    </time>
  );
}
