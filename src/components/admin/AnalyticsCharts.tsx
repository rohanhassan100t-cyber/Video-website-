"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart } from "recharts";

type DailyPoint = { day: string; anime: number; episodes: number };
type GenrePoint = { genre: string; titles: number };
type TypePoint = { type: string; total: number };

const tooltipStyle = { background: "#0b1424", border: "1px solid #334155", borderRadius: 12, color: "#e2e8f0" };

export default function AnalyticsCharts({ daily, genres, types }: { daily: DailyPoint[]; genres: GenrePoint[]; types: TypePoint[] }) {
  return <div className="grid gap-4 xl:grid-cols-2">
    <section className="rounded-2xl border border-white/[.07] bg-[#14233a] p-4 sm:p-5 xl:col-span-2">
      <div className="mb-5"><h2 className="font-semibold text-white">Catalogue activity</h2><p className="mt-1 text-xs text-slate-400">New anime and episode records over the last 14 days</p></div>
      <div className="h-[260px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={daily} margin={{top:8,right:12,left:-18,bottom:0}}><CartesianGrid stroke="#ffffff12" vertical={false}/><XAxis dataKey="day" tick={{fill:"#94a3b8",fontSize:10}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle}/><Line type="monotone" dataKey="anime" name="Anime" stroke="#22d3ee" strokeWidth={2.5} dot={false}/><Line type="monotone" dataKey="episodes" name="Episodes" stroke="#818cf8" strokeWidth={2.5} dot={false}/></LineChart></ResponsiveContainer></div>
    </section>
    <section className="rounded-2xl border border-white/[.07] bg-[#14233a] p-4 sm:p-5">
      <h2 className="font-semibold text-white">Top genres</h2><p className="mt-1 text-xs text-slate-400">Most common genres in the anime library</p>
      {genres.length ? <div className="mt-4 h-[240px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={genres} layout="vertical" margin={{top:4,right:12,left:8,bottom:0}}><CartesianGrid stroke="#ffffff12" horizontal={false}/><XAxis type="number" allowDecimals={false} tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="genre" width={92} tick={{fill:"#94a3b8",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle}/><Bar dataKey="titles" name="Titles" fill="#22d3ee" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></div> : <div className="mt-4 flex h-[240px] items-center justify-center text-sm text-slate-500">No genre data available.</div>}
    </section>
    <section className="rounded-2xl border border-white/[.07] bg-[#14233a] p-4 sm:p-5">
      <h2 className="font-semibold text-white">Media distribution</h2><p className="mt-1 text-xs text-slate-400">Catalogue breakdown by media type</p>
      {types.length ? <div className="mt-4 h-[240px]"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={types} dataKey="total" nameKey="type" innerRadius={55} outerRadius={88} paddingAngle={3}>{types.map((item,index)=><Cell key={item.type} fill={["#22d3ee","#818cf8","#34d399","#f59e0b"][index%4]}/>)}</Pie><Tooltip contentStyle={tooltipStyle}/></PieChart></ResponsiveContainer></div> : <div className="mt-4 flex h-[240px] items-center justify-center text-sm text-slate-500">No media type data available.</div>}
      <div className="flex flex-wrap justify-center gap-3">{types.map((item,index)=><span key={item.type} className="text-xs text-slate-400">{item.type}: <b className="text-slate-200">{item.total}</b></span>)}</div>
    </section>
  </div>;
}
