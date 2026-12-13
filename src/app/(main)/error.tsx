"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card">
      <h1>Something went wrong</h1>
      <p>Nothing else was changed. You can try that again.</p>
      <button className="primary" type="button" onClick={reset}>Try again</button>
    </div>
  );
}
