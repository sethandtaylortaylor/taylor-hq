import { createHousehold } from "@/app/actions";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;
  return (
    <main className="auth">
      <h1>Your household</h1>
      {query.error ? <p className="banner error" role="status">{query.error}</p> : null}
      <p className="muted">Kids are members here. They do not get a login.</p>
      <form action={createHousehold}>
        <label className="field"><span>Household name</span><input name="household" defaultValue="Taylor Family" required aria-label="Household name" /></label>
        <label className="field"><span>Your name</span><input name="name" defaultValue="Seth" required aria-label="Your name" /></label>
        {["Zayn", "Judah", "Maizy", "McLaren"].map((kid) => (
          <label key={kid} className="field"><span>Child</span><input name="kid" defaultValue={kid} aria-label={`Child ${kid}`} /></label>
        ))}
        <button className="primary" type="submit">Create household</button>
      </form>
    </main>
  );
}
