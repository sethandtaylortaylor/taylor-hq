"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nextSignInLock, type SignInLock } from "@/lib/sign-in-lockout";
import { createBrowser } from "@/lib/supabase/browser";

const FAIL_KEY = "taylor-sign-in-fails";

function readLock(): SignInLock {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(FAIL_KEY) ?? "") as SignInLock;
    if (typeof parsed?.count === "number") return { count: parsed.count, until: Number(parsed.until) || 0 };
  } catch {
    // A bad stored value just means there is no lock yet.
  }
  return { count: 0, until: 0 };
}

function safeNext(next: string) {
  if (!next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

export function PasskeyButton({ mode }: { mode: "register" | "signin" }) {
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();
  async function run() {
    const supabase = createBrowser();
    const result = mode === "register" ? await supabase.auth.registerPasskey() : await supabase.auth.signInWithPasskey();
    if (result.error) {
      const detail = result.error.message || "Passkey was not added";
      setMessage(mode === "register" ? `Could not add a passkey here. ${detail}` : `No passkey on this device yet. ${detail}`);
      return;
    }
    if (mode === "signin") router.push("/");
    else setMessage("Passkey saved on this device.");
  }
  return (
    <div>
      <button className="chip" type="button" onClick={() => void run()} data-testid={mode === "register" ? "passkey-register" : "passkey-signin"}>
        {mode === "register" ? "Add a passkey" : "Sign in with a passkey"}
      </button>
      {message ? <p role="status">{message}</p> : null}
    </div>
  );
}

export function SignInForm({ next = "/", notice }: { next?: string; notice?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [lock, setLock] = useState<SignInLock>({ count: 0, until: 0 });
  const [now, setNow] = useState(0);
  const timer = useRef<number | null>(null);
  const locked = now > 0 && lock.until > now;
  const waitSeconds = locked ? Math.ceil((lock.until - now) / 1000) : 0;

  useEffect(() => {
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []);

  function arm(next: SignInLock) {
    setLock(next);
    setNow(Date.now());
    if (timer.current) window.clearInterval(timer.current);
    if (next.until <= Date.now()) return;
    timer.current = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (readLock().until <= current && timer.current) {
        window.clearInterval(timer.current);
        timer.current = null;
      }
    }, 250);
  }

  async function submit(formData: FormData) {
    const current = readLock();
    if (current.until > Date.now()) {
      arm(current);
      return;
    }
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const supabase = createBrowser();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const nextLock = nextSignInLock(current.count);
      sessionStorage.setItem(FAIL_KEY, JSON.stringify(nextLock));
      arm(nextLock);
      setMessage("That email or password doesn't match.");
      return;
    }
    sessionStorage.removeItem(FAIL_KEY);
    window.location.assign(safeNext(next));
  }

  return (
    <>
      {notice ? <p className="banner error" role="alert">{notice}</p> : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
      >
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" required autoComplete="username" aria-label="Email" data-testid="email" />
        </label>
        <label className="field">
          <span>Password</span>
          <input name="password" type="password" required autoComplete="current-password" aria-label="Password" data-testid="password" />
        </label>
        <button className="primary" type="submit" data-testid="sign-in" disabled={locked}>Sign in</button>
        {message ? <p className="banner error" role="alert" data-testid="sign-in-error">{message}</p> : null}
        {locked ? <p role="status">Try again in {waitSeconds} seconds.</p> : null}
      </form>
      <PasskeyButton mode="signin" />
    </>
  );
}
