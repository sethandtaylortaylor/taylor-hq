import { SignInForm } from "@/components/passkey";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;
  const notice = query.error?.slice(0, 140);
  return (
    <main className="auth">
      <p className="brand">Taylor HQ</p>
      <h1>Welcome home</h1>
      <p className="muted">Sign in with your email and password. A passkey can come after that.</p>
      <SignInForm notice={notice} />
    </main>
  );
}
