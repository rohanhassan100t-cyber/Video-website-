"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { month: string; anime: number; episodes: number };
type Genre = { genre: string; total: number };

export default function DashboardCharts({ growth, genres }: { growth: Point[]; genres: Genre[] }) {
  return <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
    <section className="rounded-2xl border border-white/[.06] bg-[#14233a] p-4 sm:p-5">
      <div className="mb-5 flex items-start justify-between"><div><h2 className="font-semibold text-white">Library growth</h2><p className="mt-1 text-xs text-slate-400">Anime and episode records by month</p></div><span className="rounded-lg border border-cyan-300/15 bg-cyan-300/5 px-2.5 py-1 text-[10px] font-semibold text-cyan-200">6 months</span></div>
      <div className="h-[230px] w-full">
        <ResponsiveContainer width="100%" height="100%"><LineChart data={growth} margin={{top:8,right:10,left:-20,bottom:0}}><CartesianGrid stroke="#ffffff12" vertical={false}/><XAxis dataKey="month" tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#0f1b2d",border:"1px solid #334155",borderRadius:12,color:"#e2e8f0"}}/><Line type="monotone" dataKey="anime" name="Anime" stroke="#22d3ee" strokeWidth={2.5} dot={false} activeDot={{r:4}}/><Line type="monotone" dataKey="episodes" name="Episodes" stroke="#818cf8" strokeWidth={2.5} dot={false} activeDot={{r:4}}/></LineChart></ResponsiveContainer>
      </div>
      <div className="mt-3 flex gap-5 text-[11px] text-slate-400"><span className="flex items-center gap-2"><i className="size-2 rounded-full bg-cyan-300"/>Anime</span><span className="flex items-center gap-2"><i className="size-2 rounded-full bg-indigo-400"/>Episodes</span></div>
    </section>
    <section className="rounded-2xl border border-white/[.06] bg-[#14233a] p-4 sm:p-5">
      <div className="mb-5"><h2 className="font-semibold text-white">Top genres</h2><p className="mt-1 text-xs text-slate-400">Genre distribution in your library</p></div>
      {genres.length ? <div className="h-[230px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={genres} layout="vertical" margin={{top:0,right:12,left:8,bottom:0}}><CartesianGrid stroke="#ffffff12" horizontal={false}/><XAxis type="number" allowDecimals={false} tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="genre" width={82} tick={{fill:"#94a3b8",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#0f1b2d",border:"1px solid #334155",borderRadius:12,color:"#e2e8f0"}}/><Bar dataKey="total" name="Titles" fill="#22d3ee" radius={[0,5,5,0]} barSize={13}/></BarChart></ResponsiveContainer></div> : <div className="flex h-[230px] items-center justify-center text-sm text-slate-500">Genre data is not available yet.</div>}
    </section>
  </div>;
}
