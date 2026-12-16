"use client";

import { useSyncExternalStore } from "react";
import { friendlyTime } from "@/lib/format";

const subscribe = () => () => {};
export function ClientTime({ iso }: { iso: string }) {
  // Match prerendered markup during hydration, then switch to the device clock.
  const local = useSyncExternalStore(subscribe, () => true, () => false);
  const date = new Date(iso);
  return <time dateTime={iso} className="nums">{local ? friendlyTime(date) :
    new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",hour:"numeric",minute:"2-digit"}).format(date)}</time>;
}
