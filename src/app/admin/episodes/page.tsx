import Link from "next/link";
import { bulkEpisodes, deleteEpisode, saveEpisode, toggleEpisode } from "@/actions/admin";
import DeleteButton from "@/components/admin/DeleteButton";
import { requireAdmin } from "@/lib/auth";

const input = "w-full rounded bg-neutral-800 px-3 py-2";
const button = "rounded bg-brand px-4 py-2 font-semibold";
type Subtitle = { label: string; lang: string; url: string };

export default async function AdminEpisodesPage({ searchParams }: { searchParams: Promise<{ msg?: string; anime?: string; edit?: string }> }) {
  const { msg, anime, edit } = await searchParams;
  const db = await requireAdmin();
  const animeId = Number(anime) || 0;
  const [{ data: titles }, { data: episodes }] = await Promise.all([
    db.from("anime").select("id,title").order("title").limit(500),
    db.from("episodes").select("*").eq("anime_id", animeId).order("number"),
  ]);
  const item = episodes?.find((e) => e.id === Number(edit));
  const field = (name: string, label: string) => (
    <input name={name} placeholder={label} aria-label={label} defaultValue={item?.[name] ?? ""} className={input} />
  );

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      {msg && <p role="status" className="rounded bg-card p-3">{msg}</p>}
      <form className="flex gap-2">
        <select name="anime" aria-label="Title" defaultValue={animeId || ""} required className={input}>
          <option value="">Select a title</option>
          {titles?.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <button className={button}>Open</button>
      </form>
      {animeId > 0 && (
        <>
          <form key={item?.id ?? "new"} action={saveEpisode} className="space-y-2 rounded-lg bg-card p-4">
            <h2 className="font-bold">{item ? "Edit episode" : "Add episode"}</h2>
            <input type="hidden" name="id" value={item?.id ?? ""} />
            <input type="hidden" name="anime_id" value={animeId} />
            {field("number", "Episode number")}
            {field("title", "Episode title")}
            {field("video_url", "Video URL (m3u8, mp4 or YouTube)")}
            {field("thumbnail_url", "Thumbnail URL")}
            {field("duration", "Duration (seconds)")}
            <textarea name="subtitles" aria-label="Subtitles" placeholder="Subtitles, one per line: Label | en | https://.../file.vtt" defaultValue={(item?.subtitles as Subtitle[] | undefined)?.map((s) => `${s.label} | ${s.lang} | ${s.url}`).join("\n") ?? ""} className={input} />
            <button className={button}>Save</button>
            {item && <Link href={`/admin/episodes?anime=${animeId}`} className="ml-3 text-sm">Cancel</Link>}
          </form>
          <form action={bulkEpisodes} className="space-y-2 rounded-lg bg-card p-4">
            <h2 className="font-bold">Bulk upload</h2>
            <input type="hidden" name="anime_id" value={animeId} />
            <textarea name="lines" required rows={5} aria-label="Bulk episodes" placeholder="1 | First episode | https://example.com/ep1.m3u8" className={input} />
            <button className={button}>Save all</button>
          </form>
          <ul className="space-y-2">
            {episodes?.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 rounded bg-card p-3">
                <span className="flex-1">{e.number}. {e.title ?? "Episode"}</span>
                <Link href={`/admin/episodes?anime=${animeId}&edit=${e.id}`} className="text-sm">Edit</Link>
                <form action={toggleEpisode}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="anime_id" value={animeId} />
                  <input type="hidden" name="active" value={String(e.is_active)} />
                  <button className="rounded bg-neutral-800 px-3 py-1 text-sm">{e.is_active ? "Active" : "Hidden"}</button>
                </form>
                <form action={deleteEpisode}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="anime_id" value={animeId} />
                  <DeleteButton />
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
