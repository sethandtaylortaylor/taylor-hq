"use client";

import { useEffect, useState } from "react";
import { createBrowser } from "@/lib/supabase/browser";

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Signing you in");

  useEffect(() => {
    const supabase = createBrowser();
    const url = new URL(window.location.href);
    const next = sessionStorage.getItem("taylor-next") || url.searchParams.get("next") || "/";
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type");
    const code = url.searchParams.get("code");

    async function finish() {
      if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as "magiclink" });
        if (error) {
          window.location.replace("/sign-in?error=That%20link%20did%20not%20work");
          return;
        }
        window.location.replace(next);
        return;
      }
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          window.location.replace("/sign-in?error=That%20link%20did%20not%20work");
          return;
        }
        window.location.replace(next);
        return;
      }
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        setMessage("That link did not work.");
        window.location.replace("/sign-in?error=That%20link%20did%20not%20work");
        return;
      }
      window.location.replace(next);
    }

    void finish();
  }, []);

  return (
    <main className="auth">
      <h1>{message}</h1>
    </main>
  );
}
