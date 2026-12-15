"use client";

import { useState } from "react";
import { createBrowser } from "@/lib/supabase/browser";

export function ChangePassword() {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(formData: FormData) {
    const password = String(formData.get("password") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    if (password.length < 10) {
      setOk(false);
      setMessage("Use at least 10 characters.");
      return;
    }
    if (password !== confirm) {
      setOk(false);
      setMessage("Those passwords don't match.");
      return;
    }
    const supabase = createBrowser();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setOk(false);
      setMessage("Couldn't update the password. Try again.");
      return;
    }
    setOk(true);
    setMessage("Password updated.");
  }

  return (
    <form action={submit}>
      <label className="field">
        <span>New password</span>
        <input name="password" type="password" autoComplete="new-password" required aria-label="New password" />
      </label>
      <label className="field">
        <span>Confirm password</span>
        <input name="confirm" type="password" autoComplete="new-password" required aria-label="Confirm password" />
      </label>
      <button className="primary" type="submit">Change password</button>
      {message ? (
        <p className={ok ? "banner ok" : "banner error"} role="status" data-testid="password-status">{message}</p>
      ) : null}
    </form>
  );
}
