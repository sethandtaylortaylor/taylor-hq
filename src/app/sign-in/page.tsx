import { SignInForm } from "@/components/passkey";

export default function SignInPage() {
  return (
    <main className="auth">
      <p className="brand">Taylor HQ</p>
      <h1>Welcome home</h1>
      <p className="muted">We will email you a sign-in link. A passkey can come after that.</p>
      <SignInForm />
    </main>
  );
}
