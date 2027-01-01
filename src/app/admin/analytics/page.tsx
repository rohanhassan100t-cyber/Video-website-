import Link from "next/link";
import { Activity, Clapperboard, Film, RadioTower, TrendingUp } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import AnalyticsCharts from "@/components/admin/AnalyticsCharts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics | Admin", robots: { index: false } };

function dayKey(date: Date) { return date.toISOString().slice(0, 10); }

export default async function AdminAnalyticsPage() {
  if (process.env.ADMIN_ANALYTICS === "false") return <main className="mx-auto max-w-5xl p-6"><h1 className="text-2xl font-bold text-white">Analytics disabled</h1><p className="mt-2 text-sm text-slate-400">Set ADMIN_ANALYTICS=true to enable this page.</p></main>;
  const db = await requireAdmin();
  const [{ count: animeCount }, { count: episodeCount }, { data: animeRows, error: animeError }, { data: episodeRows, error: episodeError }, { data: health, error: healthError }] = await Promise.all([
    db.from("anime").select("id", { count: "exact", head: true }),
    db.from("episodes").select("id", { count: "exact", head: true }),
    db.from("anime").select("created_at,genres,media_type").order("created_at", { ascending: false }).limit(10000),
    db.from("episodes").select("created_at").order("created_at", { ascending: false }).limit(10000),
    db.from("server_health").select("slot_id,label,status,http_status,latency_ms,checked_at").order("slot_id"),
  ]);
  const dataError = animeError || episodeError || healthError;
  const anime = animeRows ?? [];
  const episodes = episodeRows ?? [];
  const today = new Date();
  const daily = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(today); date.setDate(today.getDate() - (13 - index));
    const key = dayKey(date);
    return { day: date.toLocaleDateString("en", { month: "short", day: "numeric" }), anime: anime.filter((row:any) => row.created_at && dayKey(new Date(row.created_at)) === key).length, episodes: episodes.filter((row:any) => row.created_at && dayKey(new Date(row.created_at)) === key).length };
  });
  const genreCounts = new Map<string, number>();
  for (const row of anime) {
    const list = Array.isArray(row.genres) ? row.genres : typeof row.genres === "string" ? row.genres.split(",") : [];
    for (const item of list) { const genre = String(item).trim(); if (genre) genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1); }
  }
  const genres = [...genreCounts].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([genre,titles])=>({genre,titles}));
  const typeCounts = new Map<string, number>();
  for (const row of anime) { const type = String(row.media_type || "Unspecified"); typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1); }
  const types = [...typeCounts].sort((a,b)=>b[1]-a[1]).map(([type,total])=>({type,total}));
  const servers = health ?? [];
  const online = servers.filter((server:any)=>server.status === "online").length;
  const checked = servers.filter((server:any)=>server.status === "online" || server.status === "error").length;
  const avgLatency = servers.filter((server:any)=>typeof server.latency_ms === "number").map((server:any)=>server.latency_ms);
  const latency = avgLatency.length ? Math.round(avgLatency.reduce((sum,n)=>sum+n,0)/avgLatency.length) : null;
  const stats = [
    { label: "Anime titles", value: animeCount ?? 0, hint: "Total catalogue records", icon: Film },
    { label: "Episodes", value: episodeCount ?? 0, hint: "Total episode records", icon: Clapperboard },
    { label: "Servers online", value: checked ? `${online}/${checked}` : "—", hint: "Latest saved health checks", icon: RadioTower },
    { label: "Average latency", value: latency === null ? "—" : `${latency} ms`, hint: "Across servers with a latency result", icon: Activity },
  ];
  return <main className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-cyan-300">Insights</p><h1 className="text-3xl font-bold tracking-tight text-white">Analytics</h1><p className="mt-2 text-sm text-slate-400">Catalogue trends, genre mix and latest server health.</p></div><Link href="/admin" className="rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/[.08]">Dashboard</Link></header>
    {dataError && <div role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[.07] px-4 py-3 text-sm text-red-200">Some analytics data could not be loaded. Check database permissions and the server health migration.</div>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat)=><div key={stat.label} className="rounded-2xl border border-white/[.07] bg-[#14233a] p-5"><div className="flex items-center justify-between"><span className="text-sm text-slate-400">{stat.label}</span><span className="grid size-10 place-items-center rounded-xl bg-cyan-400/10 text-cyan-200"><stat.icon size={18}/></span></div><p className="mt-5 text-3xl font-bold tabular-nums text-white">{stat.value}</p><p className="mt-1 text-xs text-slate-500">{stat.hint}</p></div>)}</section>
    <AnalyticsCharts daily={daily} genres={genres} types={types}/>
    <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[.05] p-4 sm:p-5"><div className="flex items-start gap-3"><TrendingUp className="mt-0.5 text-amber-300" size={19}/><div><h2 className="text-sm font-semibold text-amber-100">Playback analytics need persistent event tracking</h2><p className="mt-1 text-xs leading-5 text-amber-100/70">View counts, popular anime rankings, playback error rates and real-time viewers are not currently stored in the database. Player diagnostics from Step 5 are written to Vercel Runtime Logs only. This page does not invent those metrics or display them as zero.</p></div></div></section>
    <section className="rounded-2xl border border-white/[.07] bg-[#14233a] p-4 sm:p-5"><div className="mb-4"><h2 className="font-semibold text-white">Server health snapshot</h2><p className="mt-1 text-xs text-slate-400">Latest saved check per server; historical uptime is not available yet.</p></div>{servers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="pb-3 font-medium">Server</th><th className="pb-3 font-medium">Status</th><th className="pb-3 font-medium">HTTP</th><th className="pb-3 font-medium">Latency</th><th className="pb-3 font-medium">Last checked</th></tr></thead><tbody className="divide-y divide-white/[.05]">{servers.map((server:any)=><tr key={server.slot_id}><td className="py-3 font-medium text-slate-200">{server.label || `Server ${server.slot_id}`}</td><td className="py-3"><span className={server.status==="online"?"text-emerald-300":server.status==="error"?"text-red-300":"text-slate-400"}>{server.status}</span></td><td className="py-3 text-slate-400">{server.http_status ?? "—"}</td><td className="py-3 text-slate-400">{server.latency_ms == null ? "—" : `${server.latency_ms} ms`}</td><td className="py-3 text-xs text-slate-500">{server.checked_at ? new Date(server.checked_at).toLocaleString() : "—"}</td></tr>)}</tbody></table></div> : <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">No server health checks recorded yet. Run a check from Sources.</p>}</section>
  </main>;
}
