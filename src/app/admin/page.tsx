import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Clapperboard, Film, Plus, RadioTower, Settings2 } from "lucide-react";
import { signOut } from "@/actions/auth";
import { requireAdmin } from "@/lib/auth";
import DashboardCharts from "@/components/admin/DashboardCharts";
import ApiProviderStatus from "@/components/admin/ApiProviderStatus";

export const metadata: Metadata = { title: "Dashboard | Admin", robots: { index: false } };

function makeGrowth(animeRows: any[], episodeRows: any[]) {
  const now = new Date();
  const points = Array.from({length:6}, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const key = date.toLocaleDateString("en", {month:"short"});
    const count = (rows:any[]) => rows.filter(row => {
      if (!row.created_at) return false;
      const d = new Date(row.created_at);
      return d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth();
    }).length;
    return {month:key, anime:count(animeRows), episodes:count(episodeRows)};
  });
  return points;
}

export default async function AdminPage() {
  const db = await requireAdmin();
  const [anime, episodes, recentAnime, recentEpisodes, animeRows, episodeRows, health] = await Promise.all([
    db.from("anime").select("id", {count:"exact",head:true}),
    db.from("episodes").select("id", {count:"exact",head:true}),
    db.from("anime").select("id,title,created_at").order("created_at",{ascending:false}).limit(5),
    db.from("episodes").select("id,title,created_at").order("created_at",{ascending:false}).limit(5),
    db.from("anime").select("created_at,genres").order("created_at",{ascending:false}).limit(1000),
    db.from("episodes").select("created_at").order("created_at",{ascending:false}).limit(1000),
    db.from("server_health").select("slot_id,label,status,http_status,latency_ms,checked_at").order("slot_id"),
  ]);
  const activity = [
    ...(recentAnime.data ?? []).map((x:any)=>({id:"a"+x.id,title:x.title,type:"Anime",date:x.created_at})),
    ...(recentEpisodes.data ?? []).map((x:any)=>({id:"e"+x.id,title:x.title||"Episode",type:"Episode",date:x.created_at})),
  ].sort((a,b)=>new Date(b.date||0).getTime()-new Date(a.date||0).getTime()).slice(0,7);
  const genreCounts = new Map<string,number>();
  for (const row of animeRows.data ?? []) {
    const values = Array.isArray(row.genres) ? row.genres : typeof row.genres === "string" ? row.genres.split(",") : [];
    for (const raw of values) { const genre = String(raw).trim(); if (genre) genreCounts.set(genre,(genreCounts.get(genre)??0)+1); }
  }
  const genres = [...genreCounts].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([genre,total])=>({genre,total}));
  const servers = health.data ?? [];
  const down = servers.filter((s:any)=>s.status==="error");
  const stats = [
    {label:"Anime titles",value:anime.count??0,hint:"Titles in your library",href:"/admin/anime",icon:Film,tone:"cyan"},
    {label:"Episodes",value:episodes.count??0,hint:"Available episode records",href:"/admin/episodes",icon:Clapperboard,tone:"indigo"},
  ];
  return <main className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    {down.length>0 && <Link href="/admin/sources" className="flex items-center gap-3 rounded-xl border border-red-400/20 bg-red-400/[.07] px-4 py-3 text-sm text-red-200"><span className="size-2 rounded-full bg-red-400"/><span className="font-semibold">{down.length} server{down.length===1?"":"s"} reported offline</span><span className="ml-auto text-xs text-red-300">Review servers</span></Link>}
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-cyan-300"><span className="size-1.5 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]"/> Overview</div><h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Dashboard</h1><p className="mt-2 text-sm text-slate-400">Your anime catalogue and streaming control center.</p></div><div className="flex flex-wrap gap-2"><Link href="/admin/anime#anime-editor" className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-[#061323] shadow-lg shadow-cyan-950/30 transition hover:bg-cyan-300"><Plus size={16}/> Add anime</Link><Link href="/admin/api-providers" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-300/30 hover:bg-white/[.07]"><Settings2 size={16}/> Providers</Link></div></section>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(s=><Link key={s.label} href={s.href} className="rounded-2xl border border-white/[.06] bg-[#14233a] p-5 transition hover:-translate-y-0.5 hover:border-cyan-300/25"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">{s.label}</span><span className={`grid size-10 place-items-center rounded-xl ${s.tone==="cyan"?"bg-cyan-400/10 text-cyan-300":"bg-indigo-400/10 text-indigo-300"}`}><s.icon size={19}/></span></div><p className="mt-5 text-3xl font-bold tabular-nums text-white">{s.value.toLocaleString()}</p><p className="mt-1 text-xs text-slate-500">{s.hint}</p></Link>)}
      <Link href="/admin/sources" className="rounded-2xl border border-white/[.06] bg-[#14233a] p-5 transition hover:border-cyan-300/25"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">Server checks</span><span className="grid size-10 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300"><RadioTower size={19}/></span></div><p className="mt-5 text-3xl font-bold text-white">{servers.filter((s:any)=>s.status==="online").length}<span className="text-lg text-slate-500"> / {servers.length}</span></p><p className="mt-1 text-xs text-slate-500">Last recorded health results</p></Link>
      <Link href="/admin/sources" className="rounded-2xl border border-white/[.06] bg-[#14233a] p-5 transition hover:border-cyan-300/25"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-400">Offline servers</span><span className="grid size-10 place-items-center rounded-xl bg-red-400/10 text-red-300"><Activity size={19}/></span></div><p className="mt-5 text-3xl font-bold text-white">{down.length}</p><p className="mt-1 text-xs text-slate-500">Based on latest manual check</p></Link>
    </section>
    <ApiProviderStatus />
    <DashboardCharts growth={makeGrowth(animeRows.data??[],episodeRows.data??[])} genres={genres}/>
    <section className="grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
      <div className="overflow-hidden rounded-2xl border border-white/[.06] bg-[#14233a]"><div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4"><div><h2 className="font-semibold text-white">Recent activity</h2><p className="mt-1 text-xs text-slate-400">Recently added catalogue records</p></div><Link href="/admin/anime" className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">View library</Link></div>{activity.length?<div className="divide-y divide-white/[.05]">{activity.map(x=><div key={x.id} className="flex items-center gap-3 px-5 py-3.5"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[.05] text-cyan-200">{x.type==="Anime"?<Film size={16}/>:<Clapperboard size={16}/>}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-200">{x.title}</p><p className="mt-0.5 text-[11px] text-slate-500">{x.type}</p></div><span className="text-xs text-slate-500">{x.date?new Date(x.date).toLocaleDateString():"—"}</span></div>)}</div>:<div className="p-9 text-center text-sm text-slate-500">No content has been added yet.</div>}</div>
      <div className="rounded-2xl border border-white/[.06] bg-[#14233a] p-5"><h2 className="font-semibold text-white">Quick access</h2><div className="mt-4 space-y-2">{[["Anime library","/admin/anime"],["Episode manager","/admin/episodes"],["Server settings","/admin/sources"],["API providers","/admin/api-providers"],["Analytics","/admin/analytics"]].map(([label,href])=><Link key={href} href={href} className="flex items-center justify-between rounded-xl border border-white/[.06] bg-white/[.025] px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-cyan-300/20 hover:bg-cyan-300/5 hover:text-white">{label}<span className="text-cyan-300">Open</span></Link>)}</div><form action={signOut} className="mt-5 border-t border-white/[.06] pt-4"><button className="w-full rounded-xl border border-red-400/20 bg-red-500/[.06] px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/10">Sign out</button></form></div>
    </section>
  </main>;
}
