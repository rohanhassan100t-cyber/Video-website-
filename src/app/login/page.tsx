import type { Metadata } from "next";
import { signIn } from "@/actions/auth";

export const metadata: Metadata = { title: "Admin Login", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const input = "w-full rounded bg-neutral-800 px-4 py-3 outline-none focus:ring-2 focus:ring-brand";
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <form action={signIn} className="w-full max-w-sm space-y-4 rounded-lg bg-card p-6">
        <h1 className="text-2xl font-bold">Admin Login</h1>
        {error && <p role="alert" className="text-sm text-red-400">Sign in failed.</p>}
        <input name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="email" className={input} />
        <input name="password" type="password" required minLength={6} placeholder="Password" aria-label="Password" autoComplete="current-password" className={input} />
        <button className="w-full rounded bg-brand py-3 font-semibold">Sign In</button>
      </form>
    </main>
  );
}
