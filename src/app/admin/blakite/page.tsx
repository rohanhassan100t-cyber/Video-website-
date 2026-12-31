import { saveBlakiteSource, deleteBlakiteSource, bulkSaveBlakiteSources, setBlakiteFanDub } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";

const input = "w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-red-500/60 focus:ring-2 focus:ring-red-500/10";
const button = "rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/20 transition hover:bg-red-500 disabled:opacity-50";

export default async function BlakiteAdminPage({ searchParams }: { searchParams: Promise<{ anime?: string; msg?: string }> }) {
  const { anime, msg } = await searchParams;
  const db = await requireAdmin();
  const animeId = Number(anime) || 0;
  const [{ data: titles }, { data: episodes }, { data: selectedTitle }] = await Promise.all([
    db.from("anime").select("id,title").order("title").limit(500),
    db.from("episodes").select("id,number,title").eq("anime_id", animeId).order("number"),
    db.from("anime").select("fan_dub").eq("id", animeId).maybeSingle(),
  ]);
  const ids = (episodes ?? []).map((e) => e.id);
  const { data: saved } = ids.length
    ? await db.from("episode_video_sources").select("id,episode_id,content_id,season_number,episode_number,embed_url,stream_url,download_url").eq("label", "Blakite").in("episode_id", ids)
    : { data: [] };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
      <div>
        <h1 className="text-2xl font-black text-white">Blakite Episode Links</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Add each title's Content ID and save Embed, Stream and Download URLs separately for every episode. Only add links you are authorized to use.</p>
      </div>
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <form className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:flex-row">
        <select name="anime" aria-label="Select anime" defaultValue={animeId || ""} required className={input}>
          <option value="">Select anime / title</option>
          {titles?.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <button className={button}>Load Episodes</button>
      </form>
      {animeId > 0 && (
        <>
          <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-bold text-white">Fan Dub Category</h2><p className="mt-1 text-xs text-slate-400">Turn this title on to show it in the Fan Dub section of the website.</p></div>
            <form action={setBlakiteFanDub} className="flex items-center gap-3">
              <input type="hidden" name="anime_id" value={animeId} />
              <input type="hidden" name="fan_dub" value={String(selectedTitle?.fan_dub !== true)} />
              <button className={button}>{selectedTitle?.fan_dub ? "Fan Dub ON — Turn OFF" : "Fan Dub OFF — Turn ON"}</button>
            </form>
          </section>
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
            <div><h2 className="font-bold text-white">Bulk Add Episode Links</h2><p className="mt-1 text-xs leading-5 text-slate-400">Paste one episode per line. Format: Episode | Season | Provider Episode | Embed URL | Stream URL | Download URL. Season defaults to 1 and Provider Episode defaults to Episode.</p></div>
            <form action={bulkSaveBlakiteSources} className="space-y-3">
              <input type="hidden" name="anime_id" value={animeId} />
              <label className="block space-y-1 text-xs text-slate-400">Blakite Content ID<input name="content_id" required defaultValue={(saved ?? []).find((s) => s.content_id)?.content_id ?? ""} placeholder="0223564" className={input} /></label>
              <textarea name="lines" required rows={7} className={input} placeholder={"1 | 1 | 1 | https://blakiteapi.xyz/embed/0223564/1-1 | https://blakiteapi.xyz/stream/0223564/1-1 | https://blakiteapi.xyz/download/0223564/1-1\n2 | 1 | 2 | https://blakiteapi.xyz/embed/0223564/1-2 | https://blakiteapi.xyz/stream/0223564/1-2 | https://blakiteapi.xyz/download/0223564/1-2"} />
              <button className={button}>Save All Episode Links</button>
            </form>
          </section>
          <section className="space-y-4">
          {(episodes ?? []).length === 0 && <p className="rounded-xl border border-white/10 bg-[#101624] p-5 text-sm text-slate-400">No saved episodes for this title yet. Add episodes from the Episodes page first.</p>}
          {(episodes ?? []).map((episode) => {
            const link = (saved ?? []).find((s) => s.episode_id === episode.id);
            return (
              <article key={episode.id} className="space-y-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
                <h2 className="font-bold text-white">Episode {episode.number}{episode.title ? ` — ${episode.title}` : ""}</h2>
                <form action={saveBlakiteSource} className="grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="anime_id" value={animeId} />
                  <input type="hidden" name="episode_id" value={episode.id} />
                  <label className="space-y-1 text-xs text-slate-400">Blakite Content ID<input name="content_id" required defaultValue={link?.content_id ?? ""} placeholder="e.g. 0223564" className={input} /></label>
                  <label className="space-y-1 text-xs text-slate-400">Season number<input name="season_number" type="number" min="1" required defaultValue={link?.season_number ?? 1} className={input} /></label>
                  <label className="space-y-1 text-xs text-slate-400">Episode number on provider<input name="episode_number" type="number" min="1" required defaultValue={link?.episode_number ?? episode.number} className={input} /></label>
                  <div />
                  <label className="space-y-1 text-xs text-slate-400 sm:col-span-2">Embed URL<input name="embed_url" type="url" defaultValue={link?.embed_url ?? ""} placeholder="https://blakiteapi.xyz/embed/CONTENT_ID/SEASON-EPISODE" className={input} /></label>
                  <label className="space-y-1 text-xs text-slate-400 sm:col-span-2">Stream URL<input name="stream_url" type="url" defaultValue={link?.stream_url ?? ""} placeholder="https://blakiteapi.xyz/stream/CONTENT_ID/SEASON-EPISODE" className={input} /></label>
                  <label className="space-y-1 text-xs text-slate-400 sm:col-span-2">Download URL<input name="download_url" type="url" defaultValue={link?.download_url ?? ""} placeholder="https://blakiteapi.xyz/download/CONTENT_ID/SEASON-EPISODE" className={input} /></label>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <button className={button}>Save Episode Links</button>
                  </div>
                </form>
                {link && (
                  <form action={deleteBlakiteSource}>
                    <input type="hidden" name="anime_id" value={animeId} />
                    <input type="hidden" name="episode_id" value={episode.id} />
                    <button className="rounded-xl border border-red-500/30 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10">Remove Blakite Links</button>
                  </form>
                )}
                {!link && <p className="text-xs text-slate-500">No Blakite URLs saved for this episode.</p>}
              </article>
            );
          })}
          </section>
        </>
      )}
    </main>
  );
}
