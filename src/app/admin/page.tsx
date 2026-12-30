import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/actions/auth";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin Dashboard", robots: { index: false } };

export default async function AdminPage() {
  const supabase = await requireAdmin();
  const [anime, episodes] = await Promise.all([
    supabase.from("anime").select("*", { count: "exact", head: true }),
    supabase.from("episodes").select("*", { count: "exact", head: true }),
  ]);
  const stats = [
    { label: "Titles in library", value: anime.count ?? 0, detail: "Anime and other titles", href: "/admin/anime", tone: "from-violet-500/20 to-indigo-500/5", mark: "LIBRARY" },
    { label: "Total episodes", value: episodes.count ?? 0, detail: "Manage episode listings", href: "/admin/episodes", tone: "from-rose-500/20 to-orange-500/5", mark: "CONTENT" },
  ];
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-7 sm:px-7 sm:py-9">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1b2033] via-[#151a2a] to-[#101522] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-red-500/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-red-300">Your workspace</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Dashboard overview</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">Welcome to your VidBinge control center. Manage your content and keep your streaming library organized.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/admin/anime" className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold shadow-lg shadow-red-950/30 transition hover:bg-red-500">Manage anime</Link>
            <Link href="/admin/episodes" className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10">Manage episodes</Link>
          </div>
        </div>
      </section>
      <section>
        <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">At a glance</p><h2 className="mt-1 text-xl font-bold">Library statistics</h2></div><span className="text-xs text-slate-500">Live database counts</span></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {stats.map((s) => <Link key={s.label} href={s.href} className={`group rounded-2xl border border-white/10 bg-gradient-to-br ${s.tone} p-5 transition hover:-translate-y-0.5 hover:border-white/20`}>
            <div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">{s.label}</span><span className="rounded-lg border border-white/10 bg-black/10 px-2 py-1 text-[9px] font-bold tracking-widest text-slate-400">{s.mark}</span></div>
            <p className="mt-5 text-4xl font-black tabular-nums">{s.value.toLocaleString()}</p><p className="mt-2 text-xs text-slate-500">{s.detail}</p>
          </Link>)}
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <Link href="/admin/anime" className="rounded-2xl border border-white/10 bg-[#101624] p-5 transition hover:border-red-500/30"><p className="text-xs font-bold uppercase tracking-widest text-red-300">Content</p><h3 className="mt-2 text-lg font-bold">Anime management</h3><p className="mt-2 text-sm leading-6 text-slate-500">Import titles from AniList, add or edit details, and maintain your catalogue.</p></Link>
        <Link href="/admin/episodes" className="rounded-2xl border border-white/10 bg-[#101624] p-5 transition hover:border-red-500/30"><p className="text-xs font-bold uppercase tracking-widest text-red-300">Streaming</p><h3 className="mt-2 text-lg font-bold">Episodes and video sources</h3><p className="mt-2 text-sm leading-6 text-slate-500">Manage episode links, alternate sources and personal video visibility.</p></Link>
      </section>
      <form action={signOut} className="flex justify-end border-t border-white/10 pt-5"><button className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-200">Sign out</button></form>
    </main>
  );
}
