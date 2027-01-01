import { saveGlobalVideoSources } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";
import ServerHealthCheck from "@/components/admin/ServerHealthCheck";

type Slot = { id: number; label: string; url: string; enabled: boolean };
const defaultSlots: Slot[] = [
  { id: 1, label: "VidLink", url: "https://vidlink.pro/anime/{malId}/{episode}/{type}?fallback=true&autoplay=false", enabled: true },
  { id: 2, label: "Vidora", url: "https://vidora.ac/anime/{malId}/{episode}/{type}?fallback=true", enabled: true },
  { id: 3, label: "Kuroko Server 1", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=1", enabled: true },
  { id: 4, label: "Kuroko Server 2", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=2", enabled: true },
  { id: 5, label: "Custom source", url: "", enabled: false },
];
const input = "w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-red-500/60 focus:ring-2 focus:ring-red-500/10";
const button = "rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/20 transition hover:bg-red-500";

export default async function AdminSourcesPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const db = await requireAdmin();
  const { data } = await db.from("site_settings").select("value").eq("key", "global_video_sources").maybeSingle();
  const savedSlots = (data?.value?.slots ?? []) as Slot[];
  const slots = defaultSlots.map((fallback) => (() => { const saved = savedSlots.find((slot) => slot.id === fallback.id); return saved?.url?.trim() ? saved : fallback; })());
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
      <div><h1 className="text-2xl font-black text-white">Global video sources</h1><p className="mt-2 text-sm leading-6 text-slate-400">Five editable anime player slots. Only use player links for content you are authorized to stream.</p></div>
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <ServerHealthCheck />
      <form action={saveGlobalVideoSources} className="space-y-4">
        {slots.map((slot) => {
          const id = slot.id;
          return (
            <section key={id} className="space-y-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-white">Video source {id}</h2><label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name={`source_${id}_enabled`} defaultChecked={slot.enabled} className="h-4 w-4 accent-red-500" />Enabled</label></div>
              <input name={`source_${id}_label`} defaultValue={slot.label} maxLength={60} aria-label={`Source ${id} name`} placeholder="Source name" className={input} />
              <input name={`source_${id}_url`} defaultValue={slot.url} type="url" aria-label={`Source ${id} URL`} placeholder="https://player.example/embed/{malId}/{episode}/{type}" className={input} />
              <p className="text-xs leading-5 text-slate-500">Placeholders: {"{malId}"} = MyAnimeList ID, {"{anilistId}"} = AniList ID, {"{episode}"} = episode number, {"{type}"} = sub or dub. You can edit or disable any slot.</p>
            </section>
          );
        })}
        <button className={button}>Save five source slots</button>
      </form>
    </main>
  );
}
