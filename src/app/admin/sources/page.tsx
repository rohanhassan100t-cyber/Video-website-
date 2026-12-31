import { saveGlobalVideoSources } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";

type Slot = { id: number; label: string; url: string; enabled: boolean };
const defaultSlots: Slot[] = [
  { id: 1, label: "VidLink", url: "https://vidlink.pro/anime/{malId}/{episode}/{type}?fallback=true&autoplay=false", enabled: true },
  { id: 2, label: "Anime Source 2", url: "", enabled: false },
  { id: 3, label: "Anime Source 3", url: "", enabled: false },
  { id: 4, label: "Anime Source 4", url: "", enabled: false },
  { id: 5, label: "Anime Source 5", url: "", enabled: false },
];
const input = "w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-red-500/60 focus:ring-2 focus:ring-red-500/10";
const button = "rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/20 transition hover:bg-red-500";

export default async function AdminSourcesPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const db = await requireAdmin();
  const { data } = await db.from("site_settings").select("value").eq("key", "global_video_sources").maybeSingle();
  const savedSlots = (data?.value?.slots ?? []) as Slot[];\n  const slots = savedSlots.length ? savedSlots : defaultSlots;
  const byId = (id: number) => slots.find((slot) => slot.id === id);
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
      <div><h1 className="text-2xl font-black text-white">Global video sources</h1><p className="mt-2 text-sm leading-6 text-slate-400">Configure up to five reusable, authorized video player links. Enabled sources appear in the player for every anime episode.</p></div>
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <form action={saveGlobalVideoSources} className="space-y-4">
        {Array.from({ length: 5 }, (_, index) => {
          const id = index + 1;
          const slot = byId(id);
          return (
            <section key={id} className="space-y-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-white">Video source {id}</h2><label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name={`source_${id}_enabled`} defaultChecked={slot?.enabled ?? false} className="h-4 w-4 accent-red-500" />Enabled</label></div>
              <input name={`source_${id}_label`} defaultValue={slot?.label ?? `Source ${id}`} maxLength={60} aria-label={`Source ${id} name`} placeholder="Source name" className={input} />
              <input name={`source_${id}_url`} defaultValue={slot?.url ?? ""} type="url" aria-label={`Source ${id} URL`} placeholder="https://your-authorized-player.example/embed/{malId}/{episode}?type={type}" className={input} />
              <p className="text-xs leading-5 text-slate-500">Placeholders supported: {"{malId}"} for MyAnimeList ID, {"{episode}"} for episode number, and {"{type}"} for sub or dub. Leave blank until you have a permitted player URL.</p>
            </section>
          );
        })}
        <button className={button}>Save five source slots</button>
      </form>
    </main>
  );
}
