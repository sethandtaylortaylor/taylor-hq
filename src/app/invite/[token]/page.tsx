import { acceptInvite } from "@/app/actions";
import { SignInForm } from "@/components/passkey";
import { getUserClient } from "@/lib/session";

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const query = await searchParams;
  const { user } = await getUserClient();
  return (
    <main className="auth">
      <h1>Join the household</h1>
      {query.error ? <p className="banner error" role="status">{query.error}</p> : null}
      {user ? (
        <form action={acceptInvite}>
          <input type="hidden" name="token" value={token} />
          <label className="field"><span>Your name</span><input name="name" defaultValue="Taylor" required aria-label="Your name" /></label>
          <button className="primary" type="submit">Accept invite</button>
        </form>
      ) : (
        <>
          <p className="muted">Sign in with the invited email and password, then this page will let you join.</p>
          <SignInForm next={`/invite/${token}`} />
        </>
      )}
    </main>
  );
}
