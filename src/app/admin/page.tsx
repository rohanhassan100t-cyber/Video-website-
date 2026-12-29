import type { Metadata } from "next";
import { signOut } from "@/actions/auth";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage() {
  const supabase = await requireAdmin();
  const [anime, episodes] = await Promise.all([
    supabase.from("anime").select("*", { count: "exact", head: true }),
    supabase.from("episodes").select("*", { count: "exact", head: true }),
  ]);
  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <p className="rounded-lg bg-card p-4">Titles: {anime.count ?? 0}</p>
        <p className="rounded-lg bg-card p-4">Episodes: {episodes.count ?? 0}</p>
      </div>
      <form action={signOut} className="mt-6">
        <button className="rounded bg-neutral-800 px-4 py-2">Sign Out</button>
      </form>
    </main>
  );
}
