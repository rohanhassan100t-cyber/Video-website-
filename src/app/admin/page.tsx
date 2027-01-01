import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Clapperboard, Film, Layers3, Plus, Settings2, ShieldCheck } from "lucide-react";
import { signOut } from "@/actions/auth";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Dashboard | Admin", robots: { index: false } };

export default async function AdminPage() {
  const db = await requireAdmin();
  const [anime, episodes, recentAnime, recentEpisodes] = await Promise.all([
    db.from("anime").select("id", { count: "exact", head: true }),
    db.from("episodes").select("id", { count: "exact", head: true }),
    db.from("anime").select("id,title,created_at").order("created_at", { ascending: false }).limit(5),
    db.from("episodes").select("id,title,created_at").order("created_at", { ascending: false }).limit(5),
  ]);
  const stats = [
    { label: "Anime titles", value: anime.count ?? 0, hint: "Titles in your library", href: "/admin/anime", icon: Film, color: "text-blue-300", bg: "bg-blue-400/10" },
    { label: "Episodes", value: episodes.count ?? 0, hint: "Available episode records", href: "/admin/episodes", icon: Clapperboard, color: "text-violet-300", bg: "bg-violet-400/10" },
  ];
  const activity = [
    ...(recentAnime.data ?? []).map((x: any) => ({ id: "a"+x.id, title: x.title, type: "Anime", date: x.created_at })),
    ...(recentEpisodes.data ?? []).map((x: any) => ({ id: "e"+x.id, title: x.title || "Episode", type: "Episode", date: x.created_at })),
  ].sort((a,b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()).slice(0,7);

  return <main className="mx-auto w-full max-w-[1440px] space-y-7 px-4 py-6 sm:px-6 lg:px-8">
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-blue-300"><span className="size-1.5 rounded-full bg-blue-400 shadow-[0_0_12px_#3b82f6]"/> Control center</div><h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Dashboard</h1><p className="mt-2 text-sm text-slate-400">Your content and streaming overview.</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/admin/anime" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"><Plus size={16}/> Add anime</Link><Link href="/admin/api-providers" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/[.08]"><Settings2 size={16}/> Providers</Link></div>
    </section>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(s => <Link key={s.label} href={s.href} className="group rounded-2xl border border-white/[.07] bg-[#1e293b]/70 p-5 shadow-xl shadow-black/10 transition hover:-translate-y-0.5 hover:border-blue-400/30"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">{s.label}</span><span className={`grid size-10 place-items-center rounded-xl ${s.bg} ${s.color}`}><s.icon size={19}/></span></div><p className="mt-5 text-3xl font-bold tabular-nums text-white">{s.value.toLocaleString()}</p><p className="mt-1 text-xs text-slate-500">{s.hint}</p></Link>)}
      <Link href="/admin/sources" className="rounded-2xl border border-white/[.07] bg-[#1e293b]/70 p-5 transition hover:border-blue-400/30"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">Video servers</span><span className="grid size-10 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300"><Activity size={19}/></span></div><p className="mt-5 text-xl font-bold text-white">Manage sources</p><p className="mt-1 text-xs text-slate-500">Global server configuration</p></Link>
      <Link href="/admin/api-providers" className="rounded-2xl border border-white/[.07] bg-[#1e293b]/70 p-5 transition hover:border-blue-400/30"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">API providers</span><span className="grid size-10 place-items-center rounded-xl bg-blue-400/10 text-blue-300"><ShieldCheck size={19}/></span></div><p className="mt-5 text-xl font-bold text-white">Provider settings</p><p className="mt-1 text-xs text-slate-500">Manage connected video APIs</p></Link>
    </section>
    <section className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
      <div className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#1e293b]/55">
        <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4"><div><h2 className="font-semibold text-white">Recently added</h2><p className="mt-1 text-xs text-slate-500">Latest records in your library</p></div><Link href="/admin/anime" className="text-xs font-semibold text-blue-300 hover:text-blue-200">View library</Link></div>
        {activity.length ? <div className="divide-y divide-white/[.05]">{activity.map(x=><div key={x.id} className="flex items-center gap-3 px-5 py-3.5"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[.05] text-slate-400">{x.type==="Anime"?<Film size={16}/>:<Layers3 size={16}/>}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-200">{x.title}</p><p className="mt-0.5 text-xs text-slate-500">{x.type}</p></div><span className="text-xs text-slate-500">{x.date ? new Date(x.date).toLocaleDateString() : "—"}</span></div>)}</div> : <div className="p-8 text-center text-sm text-slate-500">No content has been added yet.</div>}
      </div>
      <div className="rounded-2xl border border-white/[.07] bg-[#1e293b]/55 p-5"><div className="mb-4 flex items-center gap-2"><Activity size={17} className="text-blue-300"/><h2 className="font-semibold text-white">Quick actions</h2></div><div className="space-y-2"><Link href="/admin/anime" className="flex items-center justify-between rounded-xl border border-white/[.06] bg-white/[.025] px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-blue-400/20 hover:bg-blue-500/5 hover:text-white">Anime library <span className="text-slate-500">Manage</span></Link><Link href="/admin/episodes" className="flex items-center justify-between rounded-xl border border-white/[.06] bg-white/[.025] px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-blue-400/20 hover:bg-blue-500/5 hover:text-white">Episodes <span className="text-slate-500">Manage</span></Link><Link href="/admin/blakite" className="flex items-center justify-between rounded-xl border border-white/[.06] bg-white/[.025] px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-blue-400/20 hover:bg-blue-500/5 hover:text-white">Bulk link mapping <span className="text-slate-500">Open</span></Link></div><form action={signOut} className="mt-5 border-t border-white/[.06] pt-4"><button className="w-full rounded-xl border border-red-400/20 bg-red-500/[.06] px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/10">Sign out</button></form></div>
    </section>
  </main>;
}
