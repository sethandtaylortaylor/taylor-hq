"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function KitchenClock({zone}: {zone:string}) {
  const router = useRouter();
  const [time,setTime] = useState("");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-US",{timeZone:zone,hour:"numeric",minute:"2-digit"});
    const tick = () => setTime(fmt.format(new Date()));
    const refresh = () => { if (!document.hidden) { tick(); router.refresh(); } };
    tick();
    const clock = setInterval(tick,15000);
    const sync = setInterval(refresh,60000);
    document.addEventListener("visibilitychange",refresh);
    return () => {
      clearInterval(clock);
      clearInterval(sync);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[zone,router]);
  return <time className="nums">{time}</time>;
}
