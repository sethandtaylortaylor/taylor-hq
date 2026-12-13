"use client";

export function ClientTime({ iso }: { iso: string }) {
  const label = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  return (
    <time dateTime={iso} className="nums">
      {label}
    </time>
  );
}
