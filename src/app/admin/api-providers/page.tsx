import { saveVideoApiProviders } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";

type Provider = { id: number; name: string; endpoint: string; videoPath: string; labelPath: string; mode: "embed" | "file"; enabled: boolean };
const defaults: Provider[] = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, name: i === 0 ? "My Anime API" : `API Provider ${i + 1}`, endpoint: i === 0 ? "https://video-api.rafinmaishal.workers.dev/" : "", videoPath: "", labelPath: "", mode: "embed", enabled: false }));
const input = "w-full rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-red-500/60";

export default async function ApiProvidersPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const db = await requireAdmin();
  const { data } = await db.from("site_settings").select("value").eq("key", "video_api_providers").maybeSingle();
  const saved = (data?.value?.providers ?? []) as Provider[];
  const providers = saved.length ? saved : defaults;
  const get = (id: number) => providers.find((provider) => provider.id === id) ?? defaults[id - 1];
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
      <header><h1 className="text-2xl font-black text-white">API Video Providers</h1><p className="mt-2 text-sm leading-6 text-slate-400">Connect up to five JSON APIs. API responses are read on the server; a matching video URL is then offered in the episode player.</p></header>
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm leading-6 text-amber-100">The API response format is not known yet. Set the JSON field path to the property containing a direct HTTPS video URL. Example: data.sources.0.url. This page does not guess the response format.</div>
      <form action={saveVideoApiProviders} className="space-y-4">
        {Array.from({ length: 5 }, (_, i) => {
          const id = i + 1;
          const p = get(id);
          return <section key={id} className="space-y-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-white">API Provider {id}</h2><label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name={`api_${id}_enabled`} defaultChecked={p.enabled} className="h-4 w-4 accent-red-500"/>Enabled</label></div>
            <label className="block space-y-1 text-xs text-slate-400">Provider name<input className={input} name={`api_${id}_name`} defaultValue={p.name}/></label>
            <label className="block space-y-1 text-xs text-slate-400">API endpoint URL<input className={input} name={`api_${id}_endpoint`} type="url" defaultValue={p.endpoint} placeholder="https://api.example.com/watch?mal={malId}&episode={episode}&type={type}"/></label>
            <label className="block space-y-1 text-xs text-slate-400">Video URL JSON path<input className={input} name={`api_${id}_video_path`} defaultValue={p.videoPath} placeholder="data.sources.0.url"/></label>
            <label className="block space-y-1 text-xs text-slate-400">Optional source label JSON path<input className={input} name={`api_${id}_label_path`} defaultValue={p.labelPath} placeholder="data.sources.0.name"/></label>
            <label className="block space-y-1 text-xs text-slate-400">Returned URL type<select className={input} name={`api_${id}_mode`} defaultValue={p.mode ?? "embed"}><option value="embed">Embedded player URL</option><option value="file">Direct MP4 / HLS video URL</option></select></label>
            <p className="text-xs leading-5 text-slate-500">URL placeholders: {"{anilistId}"}, {"{malId}"}, {"{episode}"}, {"{type}"} (sub/dub). HTTPS JSON API only. Embed mode opens a player frame; file mode plays a direct MP4/HLS URL. No API secret/key field is stored here.</p>
          </section>;
        })}
        <button className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-500">Save API providers</button>
      </form>
    </main>
  );
}
