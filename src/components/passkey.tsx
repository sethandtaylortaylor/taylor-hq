"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createBrowser } from "@/lib/supabase/browser";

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

export function SignInForm({ next = "/" }: { next?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  async function send(formData: FormData) {
    const email = String(formData.get("email") ?? "");
    sessionStorage.setItem("taylor-next", next);
    const supabase = createBrowser();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setMessage(error ? "We couldn't send that link. Try again in a moment." : "Check your inbox for a sign-in link.");
  }
  return (
    <form action={send}>
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="email" aria-label="Email" data-testid="email" />
      </label>
      <button className="primary" type="submit" data-testid="send-link">Email me a link</button>
      {message ? <p role="status">{message}</p> : null}
      <PasskeyButton mode="signin" />
    </form>
  );
}
