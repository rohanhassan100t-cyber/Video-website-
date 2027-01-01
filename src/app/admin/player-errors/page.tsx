import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

type PlayerError = {
  id: number; user_id: string | null; episode_id: number | null; anime_id: number | null;
  source_label: string; source_host: string; error_code: string; message: string; created_at: string;
};

export default async function PlayerErrorsPage() {
  const db = await requireAdmin();
  const { data, error } = await db.from("player_errors").select("id,user_id,episode_id,anime_id,source_label,source_host,error_code,message,created_at").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as PlayerError[];
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
      <header><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Playback support</p><h1 className="mt-2 text-2xl font-black text-white">Player error reports</h1><p className="mt-2 text-sm text-slate-400">Viewer reports submitted from the video player. Latest 100 reports are shown.</p></header>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">Could not load reports. Confirm that the premium player migration has been applied.</p>}
      {!error && rows.length === 0 && <div className="rounded-2xl border border-white/10 bg-[#101624] p-8 text-center text-sm text-slate-400">No player error reports yet.</div>}
      {rows.length > 0 && <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#101624]"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-white/[.04] text-xs uppercase tracking-wide text-slate-400"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Anime / Episode</th><th className="px-4 py-3">Server</th><th className="px-4 py-3">Error</th><th className="px-4 py-3">Viewer</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-white/[.06] align-top"><td className="whitespace-nowrap px-4 py-3 text-slate-400">{new Date(row.created_at).toLocaleString()}</td><td className="px-4 py-3 text-slate-300">Anime #{row.anime_id ?? "—"}<br/>Episode #{row.episode_id ?? "—"}</td><td className="px-4 py-3"><p className="font-semibold text-white">{row.source_label}</p><p className="mt-1 text-xs text-slate-500">{row.source_host}</p></td><td className="max-w-md px-4 py-3"><p className="font-semibold text-amber-200">{row.error_code}</p><p className="mt-1 whitespace-normal text-xs leading-5 text-slate-400">{row.message}</p></td><td className="px-4 py-3 text-xs text-slate-500">{row.user_id ? row.user_id.slice(0, 8) : "Guest"}</td></tr>)}</tbody></table></div>}
    </main>
  );
}
