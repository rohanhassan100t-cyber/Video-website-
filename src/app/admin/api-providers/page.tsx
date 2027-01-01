import { saveVideoApiProviders } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";

type Provider = { id: number; name: string; endpoint: string; videoPath: string; labelPath: string; mode: "embed" | "file" | "anivexa"; enabled: boolean };
const defaults: Provider[] = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, name: i === 0 ? "Anivexa API" : `API Provider ${i + 1}`, endpoint: "", videoPath: "", labelPath: "", mode: i === 0 ? "anivexa" : "embed", enabled: false }));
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
      <header><h1 className="text-2xl font-black text-white">API Video Providers</h1><p className="mt-2 text-sm leading-6 text-slate-400">Connect up to five JSON APIs, including the Anivexa anime aggregator. Existing player and episode sources remain available.</p></header>
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm leading-6 text-amber-100">Anivexa must first be deployed to a server that you control. Its maintainer warns that Vercel hosting may have poor provider availability. Paste your deployed Anivexa API base URL below, for example https://your-api.example.com. Do not paste the GitHub repository URL.</div>
      <form action={saveVideoApiProviders} className="space-y-4">
        {Array.from({ length: 5 }, (_, i) => {
          const id = i + 1;
          const p = get(id);
          return <section key={id} className="space-y-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-white">API Provider {id}</h2><label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name={`api_${id}_enabled`} defaultChecked={p.enabled} className="h-4 w-4 accent-red-500"/>Enabled</label></div>
            <label className="block space-y-1 text-xs text-slate-400">Provider name<input className={input} name={`api_${id}_name`} defaultValue={p.name}/></label>
            <label className="block space-y-1 text-xs text-slate-400">API base URL<input className={input} name={`api_${id}_endpoint`} type="url" defaultValue={p.endpoint} placeholder="https://your-anivexa-api.example.com"/></label>
            <label className="block space-y-1 text-xs text-slate-400">Integration type<select className={input} name={`api_${id}_mode`} defaultValue={p.mode ?? "embed"}><option value="anivexa">Anivexa API aggregator</option><option value="embed">Generic embedded player JSON</option><option value="file">Generic direct MP4 / HLS JSON</option></select></label>
            <label className="block space-y-1 text-xs text-slate-400">Video URL JSON path (generic APIs only)<input className={input} name={`api_${id}_video_path`} defaultValue={p.videoPath} placeholder="data.sources.0.url"/></label>
            <label className="block space-y-1 text-xs text-slate-400">Optional source label JSON path (generic APIs only)<input className={input} name={`api_${id}_label_path`} defaultValue={p.labelPath} placeholder="data.sources.0.name"/></label>
            <p className="text-xs leading-5 text-slate-500">Anivexa mode automatically reads /episodes/{'{anilistId}'} and requests each matching provider's watch route for the selected episode, including Sub and Dub. Generic mode supports { "{anilistId}" }, { "{malId}" }, { "{episode}" } and { "{type}" } URL placeholders. HTTPS only.</p>
          </section>;
        })}
        <button className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-500">Save API providers</button>
      </form>
    </main>
  );
}
