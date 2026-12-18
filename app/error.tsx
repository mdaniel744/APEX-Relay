"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <main className="wrap section">
      <h1>We couldn’t load this page</h1>
      <p>Please try again or return to the store.</p>
      <button className="primary" onClick={reset}>
        Retry
      </button>{" "}
      <a href="/">Home</a>
    </main>
  );
}
