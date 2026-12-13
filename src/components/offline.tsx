"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    queueMicrotask(sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <p className="banner" data-testid="offline-banner" role="status">
      You are offline. You can still read what was last opened on this phone.
    </p>
  );
}

export function ErrorNote() {
  const message = useSearchParams().get("error");
  if (!message) return null;
  return (
    <p className="banner error" role="status" data-testid="toast">
      {message}
    </p>
  );
}

export function ThemeSync({ theme }: { theme: string }) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return null;
}

export function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
  }, []);
  return null;
}
