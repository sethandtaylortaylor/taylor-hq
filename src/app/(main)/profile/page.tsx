import Link from "next/link";
import { createInvite, saveAppearance, saveNotifications, signOut } from "@/app/actions";
import { requireContext } from "@/lib/session";
import { ChangePassword } from "@/components/change-password";
import { ScreenHeader } from "@/components/screen-header";
import { PasskeyButton } from "@/components/passkey";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ invite?: string; error?: string }> }) {
  const query = await searchParams;
  const ctx = await requireContext();
  const origin = process.env.NEXT_PUBLIC_APP_URL || "";
  const inviteLink = query.invite ? `${origin}/invite/${query.invite}` : "";
  return (
    <>
      <ScreenHeader eyebrow={ctx.email} title="Profile" />
      <section className="card">
        <p className="eyebrow">Appearance</p>
        <form action={saveAppearance} className="chip-row">
          {(["system", "light", "dark"] as const).map((theme) => (
            <button key={theme} className="chip" type="submit" name="theme" value={theme} aria-pressed={ctx.prefs.theme === theme}>{theme}</button>
          ))}
        </form>
      </section>
      <section className="card">
        <p className="eyebrow">Notifications</p>
        <form action={saveNotifications}>
          <label className="field"><span>Quiet hours start</span><input name="quiet_start" type="time" defaultValue={(ctx.prefs.quiet_hours_start ?? "21:30").slice(0, 5)} aria-label="Quiet hours start" /></label>
          <label className="field"><span>Quiet hours end</span><input name="quiet_end" type="time" defaultValue={(ctx.prefs.quiet_hours_end ?? "06:30").slice(0, 5)} aria-label="Quiet hours end" /></label>
          <label className="field"><span>Morning digest</span><input name="digest" type="time" defaultValue={(ctx.prefs.digest_morning_at ?? "06:45").slice(0, 5)} aria-label="Morning digest" /></label>
          <label className="row"><input type="checkbox" name="notify_events" defaultChecked={ctx.prefs.notify.events !== false} /> Events</label>
          <label className="row"><input type="checkbox" name="notify_tasks" defaultChecked={ctx.prefs.notify.tasks !== false} /> Tasks</label>
          <label className="row"><input type="checkbox" name="notify_bills" defaultChecked={ctx.prefs.notify.bills !== false} /> Bills</label>
          <button className="primary" type="submit">Save notifications</button>
        </form>
        <PasskeyButton mode="register" />
        <p className="meta">These preferences are saved for your account. Scheduled push delivery is not active in this preview.</p>
      </section>
      <section className="card">
        <p className="eyebrow">Household</p>
        <p>{ctx.household.name}</p>
        <p><Link href="/setup">Set up Taylor HQ</Link></p>
        <form action={createInvite}>
          <label className="field"><span>Invite email</span><input name="email" type="email" required placeholder="taylor@example.test" aria-label="Invite email" /></label>
          <button className="primary" type="submit">Invite</button>
        </form>
        {query.invite ? <p data-testid="invite-link">Invite link: /invite/{query.invite}</p> : null}
        {inviteLink ? <p className="meta">Create that account in Supabase first. They sign in, open this link, and join. It works once, within 7 days.</p> : null}
      </section>
      <section className="card">
        <p className="eyebrow">Add to Home Screen</p>
        <details>
          <summary className="tap">Show the install steps</summary>
          <p>In Safari, tap Share, then Add to Home Screen. Taylor HQ opens full screen with its own icon.</p>
        </details>
      </section>
      <section className="card">
        <p className="eyebrow">Password</p>
        <ChangePassword />
      </section>
      <p><a className="primary tap" href="/api/export" data-testid="export">Download our data</a></p>
      <p><Link href="/family/profiles">Members</Link></p>
      <form action={signOut}><button className="ghost" type="submit">Sign out</button></form>
    </>
  );
}
