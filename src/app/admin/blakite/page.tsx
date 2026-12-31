import Link from "next/link";
import { saveBlakiteSource, deleteBlakiteSource, bulkSaveBlakiteSources, setBlakiteFanDub, addBlakiteFromSingleUrl } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";

const input = "w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1120] px-3 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-red-500/60 focus:ring-2 focus:ring-red-500/10";
const button = "rounded-lg bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-50";
const smallButton = "rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white";

export default async function BlakiteAdminPage({ searchParams }: { searchParams: Promise<{ anime?: string; msg?: string; edit?: string }> }) {
  const { anime, msg, edit } = await searchParams;
  const db = await requireAdmin();
  const animeId = Number(anime) || 0;
  const editEpisodeId = Number(edit) || 0;
  const [{ data: allTitles }, { data: episodes }, { data: selectedTitle }] = await Promise.all([
    db.from("anime").select("id,title").order("title").limit(500),
    db.from("episodes").select("id,number,title").eq("anime_id", animeId).order("number"),
    db.from("anime").select("fan_dub").eq("id", animeId).maybeSingle(),
  ]);
  // Exclude obvious demo/test records from the real title selector.
  const titles = (allTitles ?? []).filter((t) => !/\(\s*demo\s*\)|\bdemo\b/i.test(t.title));
  const episodeIds = (episodes ?? []).map((e) => e.id);
  const { data: saved } = episodeIds.length
    ? await db.from("episode_video_sources").select("id,episode_id,content_id,season_number,episode_number,embed_url,stream_url,download_url").eq("label", "Blakite").in("episode_id", episodeIds).order("episode_number")
    : { data: [] };
  const editedEpisode = (episodes ?? []).find((e) => e.id === editEpisodeId);
  const editedLink = (saved ?? []).find((s) => s.episode_id === editEpisodeId);

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-5 sm:px-7 sm:py-7">
      <header>
        <h1 className="text-xl font-black text-white">Blakite Episode Links</h1>
        <p className="mt-1 text-xs leading-5 text-slate-400">Add authorized Embed, Stream and Download links. Saved episodes stay in a compact list below.</p>
      </header>
      {msg && <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">{msg}</p>}

      <div className="rounded-xl border border-white/10 bg-[#101624] p-3">
        <p className="mb-2 text-xs leading-5 text-slate-400">How to select: choose the anime title from the list, then press “Load Title”. If the title is missing, add/import it first from Anime Library.</p>
        <form className="flex flex-col gap-2 sm:flex-row">
          <select name="anime" aria-label="Select anime" defaultValue={animeId || ""} required className={input}>
            <option value="">Select anime / title</option>
            {titles.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
          <button className={button}>Load Title</button>
        </form>
      </div>

      {animeId > 0 && (
        <>
          <section className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101624] p-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white">Fan Dub Category</h2>
              <p className="mt-1 text-xs text-slate-400">Show this title in Fan Dub.</p>
            </div>
            <form action={setBlakiteFanDub}>
              <input type="hidden" name="anime_id" value={animeId} />
              <input type="hidden" name="fan_dub" value={String(selectedTitle?.fan_dub !== true)} />
              <button className={button}>{selectedTitle?.fan_dub ? "Turn OFF" : "Turn ON"}</button>
            </form>
          </section>

          <details className="rounded-xl border border-white/10 bg-[#101624] p-3" open={saved?.length === 0}>
            <summary className="cursor-pointer list-none text-sm font-bold text-white">＋ Add one episode</summary>
            <p className="mb-3 mt-2 text-xs leading-5 text-slate-400">Add one episode whenever you want. Paste just one Blakite URL; the panel will create its Embed, Stream and Download links automatically.</p>
            {(episodes ?? []).length ? (
              <form action={addBlakiteFromSingleUrl} className="space-y-2">
                <input type="hidden" name="anime_id" value={animeId} />
                <select name="episode_id" required defaultValue="" className={input} aria-label="Choose episode">
                  <option value="">Select episode</option>
                  {(episodes ?? []).map((episode) => <option key={episode.id} value={episode.id}>Episode {episode.number}{episode.title ? ` — ${episode.title}` : ""}</option>)}
                </select>
                <input name="source_url" type="url" required placeholder="Paste one Blakite URL (Embed / Stream / Download)" className={input} />
                <button className={button}>Add This Episode</button>
              </form>
            ) : (
              <p className="text-xs text-amber-300">No episodes found. First create the episode numbers from Admin Menu → Episodes, then return here.</p>
            )}
          </details>

          <details className="rounded-xl border border-white/10 bg-[#101624] p-3" open={saved?.length === 0}>
            <summary className="cursor-pointer list-none text-sm font-bold text-white">＋ Add episode links</summary>
            <div className="mb-3 mt-2 space-y-1"><p className="text-xs leading-5 text-slate-300">Paste every Blakite link together in this box. You do not need to enter Content ID, Season, Episode, or choose Embed / Stream / Download.</p><p className="text-[11px] leading-5 text-slate-500">Automatic detection reads each URL and groups matching links by content ID, season and episode. Put one URL on each line.</p></div>
            <form action={bulkSaveBlakiteSources} className="space-y-2">
              <input type="hidden" name="anime_id" value={animeId} />
              <textarea name="lines" required rows={9} className={input} placeholder={"Paste all links here, one per line...\nhttps://blakiteapi.xyz/embed/0223564/2-1\nhttps://blakiteapi.xyz/stream/0223564/2-1\nhttps://blakiteapi.xyz/download/0223564/2-1\nhttps://blakiteapi.xyz/embed/0223564/2-2\nhttps://blakiteapi.xyz/stream/0223564/2-2\nhttps://blakiteapi.xyz/download/0223564/2-2"} />
              <button className={button}>Detect All Links & Save Episodes</button>
            </form>
          </details>

          {editedEpisode && (
            <section className="space-y-3 rounded-xl border border-red-500/20 bg-[#101624] p-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Edit Episode {editedEpisode.number}</h2>
                <Link href={`/admin/blakite?anime=${animeId}`} className="text-xs text-slate-400 hover:text-white">Cancel</Link>
              </div>
              <form action={saveBlakiteSource} className="grid gap-2 sm:grid-cols-2">
                <input type="hidden" name="anime_id" value={animeId} />
                <input type="hidden" name="episode_id" value={editedEpisode.id} />
                <input name="content_id" required defaultValue={editedLink?.content_id ?? ""} placeholder="Content ID" className={input} />
                <input name="season_number" type="number" min="1" required defaultValue={editedLink?.season_number ?? 1} placeholder="Season" className={input} />
                <input name="episode_number" type="number" min="1" required defaultValue={editedLink?.episode_number ?? editedEpisode.number} placeholder="Provider episode" className={input} />
                <div />
                <input name="embed_url" type="url" defaultValue={editedLink?.embed_url ?? ""} placeholder="Embed URL" className={`${input} sm:col-span-2`} />
                <input name="stream_url" type="url" defaultValue={editedLink?.stream_url ?? ""} placeholder="Stream URL" className={`${input} sm:col-span-2`} />
                <input name="download_url" type="url" defaultValue={editedLink?.download_url ?? ""} placeholder="Download URL" className={`${input} sm:col-span-2`} />
                <button className={`${button} sm:col-span-2`}>Update Links</button>
              </form>
            </section>
          )}

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Added Episodes</h2>
              <span className="text-xs text-slate-500">{saved?.length ?? 0} saved</span>
            </div>
            {(saved ?? []).length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-[#101624] p-4 text-xs text-slate-400">No links added yet. Open “Add episode links” to add episodes.</p>
            ) : (saved ?? []).map((link) => {
              const episode = (episodes ?? []).find((e) => e.id === link.episode_id);
              return (
                <article key={link.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#101624] px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-100">Episode {episode?.number ?? link.episode_number}{episode?.title ? ` — ${episode.title}` : ""}</p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-500">Content ID: {link.content_id} · Season {link.season_number ?? 1}</p>
                  </div>
                  <Link href={`/admin/blakite?anime=${animeId}&edit=${link.episode_id}`} className={smallButton}>Edit</Link>
                  <form action={deleteBlakiteSource}>
                    <input type="hidden" name="anime_id" value={animeId} />
                    <input type="hidden" name="episode_id" value={link.episode_id} />
                    <button className="rounded-lg border border-red-500/20 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10">Delete</button>
                  </form>
                </article>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}
