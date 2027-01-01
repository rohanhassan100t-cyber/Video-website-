import Link from "next/link";
import { bulkEpisodes, deleteEpisode, deleteVideoSource, saveEpisode, saveVideoSource, setPersonalVideoMode, toggleEpisode } from "@/actions/admin";
import DeleteButton from "@/components/admin/DeleteButton";
import { requireAdmin } from "@/lib/auth";

const input = "w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-red-500/60 focus:ring-2 focus:ring-red-500/10";
const button = "rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/20 transition hover:bg-red-500 disabled:opacity-50";
type Subtitle = { label: string; lang: string; url: string };

export default async function AdminEpisodesPage({ searchParams }: { searchParams: Promise<{ msg?: string; anime?: string; edit?: string }> }) {
  const { msg, anime, edit } = await searchParams;
  const db = await requireAdmin();
  const animeId = Number(anime) || 0;
  const { data: modeRow } = await db.from("site_settings").select("value").eq("key", "personal_video_mode").maybeSingle();
  const personalModeEnabled = modeRow?.value?.enabled === true;
  const [{ data: titles }, { data: episodes }] = await Promise.all([
    db.from("anime").select("id,title").order("title").limit(500),
    db.from("episodes").select("*").eq("anime_id", animeId).order("number"),
  ]);
  const item = episodes?.find((e) => e.id === Number(edit));
  const episodeIds = (episodes ?? []).map((e) => e.id);
  const { data: sources } = episodeIds.length
    ? await db.from("episode_video_sources").select("id,episode_id,label,video_url,sort_order").in("episode_id", episodeIds).order("sort_order")
    : { data: [] };
  const field = (name: string, label: string) => (
    <input name={name} placeholder={label} aria-label={label} defaultValue={item?.[name] ?? ""} className={input} />
  );

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-7 sm:px-7 sm:py-9">
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#101624] p-5 sm:p-6">
        <div><h2 className="text-lg font-bold tracking-tight text-white">Personal video visibility</h2><p className="text-sm leading-6 text-slate-400">When OFF, alternate/private video sources are visible only to your admin account.</p></div>
        <form action={setPersonalVideoMode}>
          <input type="hidden" name="enabled" value={String(!personalModeEnabled)} />
          <button className={button}>{personalModeEnabled ? "ON — Public access (turn OFF)" : "OFF — Admin only (turn ON)"}</button>
        </form>
      </section>
      <form className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:flex-row">
        <select name="anime" aria-label="Title" defaultValue={animeId || ""} required className={input}>
          <option value="">Select a title</option>
          {titles?.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <button className={button}>Open</button>
      </form>
      {animeId > 0 && (
        <>
          <form key={item?.id ?? "new"} action={saveEpisode} className="space-y-4 rounded-2xl border border-white/10 bg-[#101624] p-5 sm:p-6">
            <h2 className="font-bold">{item ? "Edit episode" : "Add episode"}</h2>
            <input type="hidden" name="id" value={item?.id ?? ""} />
            <input type="hidden" name="anime_id" value={animeId} />
            {field("number", "Episode number")}
            {field("title", "Episode title")}
            {field("video_url", "Primary video URL (m3u8, mp4 or YouTube)")}
            {field("thumbnail_url", "Thumbnail URL")}
            {field("duration", "Duration (seconds)")}
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-300">SEO & Media Metadata</p>
            {field("seo_slug", "Episode slug")}
            {field("meta_title", "Episode meta title")}
            {field("og_image_url", "Episode OG image URL")}
            {field("canonical_url", "Episode canonical URL")}
            {field("thumbnail_alt", "Thumbnail alt text")}
            <textarea name="meta_description" aria-label="Episode meta description" placeholder="Episode meta description" defaultValue={item?.meta_description ?? ""} className={input} /><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Skip intro / outro timing (seconds)</p>
            <div className="grid grid-cols-2 gap-2">
              {field("intro_start_seconds", "Intro start")}
              {field("intro_end_seconds", "Intro end")}
              {field("outro_start_seconds", "Outro start")}
              {field("outro_end_seconds", "Outro end")}
            </div>
            <textarea name="subtitles" aria-label="Subtitles" placeholder="Subtitles, one per line: Label | en | https://.../file.vtt" defaultValue={(item?.subtitles as Subtitle[] | undefined)?.map((s) => `${s.label} | ${s.lang} | ${s.url}`).join("\n") ?? ""} className={input} />
            <button className={button}>Save episode</button>
            {item && <Link href={`/admin/episodes?anime=${animeId}`} className="ml-3 text-sm font-semibold text-slate-400 hover:text-white">Cancel</Link>}
          </form>
          <form action={bulkEpisodes} className="space-y-2 rounded-lg bg-card p-4">
            <h2 className="font-bold">Bulk upload</h2>
            <input type="hidden" name="anime_id" value={animeId} />
            <textarea name="lines" required rows={5} aria-label="Bulk episodes" placeholder="1 | First episode | https://example.com/ep1.m3u8" className={input} />
            <button className={button}>Save all</button>
          </form>
          <section className="space-y-3">
            <h2 className="font-bold">Episodes and alternate video sources</h2>
            <p className="text-sm text-neutral-400">Add authorized MP4, M3U8 or embed URLs. Viewers can switch between active sources in the player.</p>
            <ul className="space-y-3">
              {episodes?.map((e) => {
                const episodeSources = (sources ?? []).filter((source) => source.episode_id === e.id);
                return (
                  <li key={e.id} className="space-y-4 rounded-2xl border border-white/10 bg-[#111827] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="min-w-0 flex-1 font-semibold text-slate-100">{e.number}. {e.title ?? "Episode"}</span>
                      <Link href={`/admin/episodes?anime=${animeId}&edit=${e.id}`} className="text-sm font-semibold text-slate-300 hover:text-white">Edit episode</Link>
                      <form action={toggleEpisode}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="anime_id" value={animeId} />
                        <input type="hidden" name="active" value={String(e.is_active)} />
                        <button className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10">{e.is_active ? "Active" : "Hidden"}</button>
                      </form>
                      <form action={deleteEpisode}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="anime_id" value={animeId} />
                        <DeleteButton />
                      </form>
                    </div>
                    {episodeSources.length > 0 && (
                      <ul className="space-y-1 text-sm">
                        {episodeSources.map((source) => (
                          <li key={source.id} className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate">{source.label}</span>
                            <form action={deleteVideoSource}>
                              <input type="hidden" name="source_id" value={source.id} />
                              <input type="hidden" name="anime_id" value={animeId} />
                              <button className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 hover:bg-red-500/10 hover:text-red-200">Remove</button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    )}
                    <form action={saveVideoSource} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <input type="hidden" name="episode_id" value={e.id} />
                      <input type="hidden" name="anime_id" value={animeId} />
                      <input name="label" required maxLength={60} placeholder="Source name (e.g. Server 2)" aria-label="Source name" className={input} />
                      <input name="video_url" type="url" required placeholder="Authorized MP4 / M3U8 / YouTube URL" aria-label="Video source URL" className={input} />
                      <button className={button}>Add source</button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
