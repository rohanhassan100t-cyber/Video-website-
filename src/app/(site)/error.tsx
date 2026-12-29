"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="text-neutral-400">Something went wrong.</p>
        <button onClick={reset} className="mt-4 rounded bg-brand px-5 py-2 font-semibold">Try again</button>
      </div>
    </main>
  );
}
