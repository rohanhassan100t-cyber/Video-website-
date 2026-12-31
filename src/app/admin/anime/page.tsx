import Link from "next/link";
import { deleteAnime, importAnime, saveAnime } from "@/actions/admin";
import DeleteButton from "@/components/admin/DeleteButton";
import { requireAdmin } from "@/lib/auth";

const input = "w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-red-500/60 focus:ring-2 focus:ring-red-500/10";
const button = "rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/20 transition hover:bg-red-500 disabled:opacity-50";

export default async function AdminAnimePage({ searchParams }: { searchParams: Promise<{ msg?: string; edit?: string; q?: string }> }) {
  const { msg, edit, q } = await searchParams;
  const db = await requireAdmin();
  let query = db.from("anime").select("id,title").order("created_at", { ascending: false }).limit(100);
  if (q) query = query.ilike("title", `%${q}%`);
  const [{ data: list }, { data: item }] = await Promise.all([
    query,
    db.from("anime").select("*").eq("id", Number(edit) || 0).maybeSingle(),
  ]);
  const field = (name: string, label: string) => (
    <input name={name} placeholder={label} aria-label={label} defaultValue={item?.[name] ?? ""} className={input} />
  );

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-7 sm:px-7 sm:py-9">
      {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">{msg}</p>}
      <form action={importAnime} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:flex-row">
        <input name="anilist_id" inputMode="numeric" required placeholder="AniList ID" aria-label="AniList ID" className={input} />
        <button className={button}>Import</button>
      </form>
      <form key={item?.id ?? "new"} action={saveAnime} className="space-y-2 rounded-2xl border border-white/10 bg-[#101624] p-5 sm:p-6">
        <h2 className="text-lg font-bold tracking-tight text-white">{item ? "Edit title" : "Add title"}</h2>
        <input type="hidden" name="id" value={item?.id ?? ""} />
        {field("title", "Title")}
        <input type="hidden" name="fan_dub" value="false" />\n        <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-slate-200">\n          <input type="checkbox" name="fan_dub" value="true" defaultChecked={item?.fan_dub === true} className="size-4 accent-rose-500" />\n          Show this title in Fan Dub category\n        </label>\n        <select name="media_type" aria-label="Type" defaultValue={item?.media_type ?? "anime"} className={input}>
          <option value="anime">Anime</option>
          <option value="movie">Movie</option>
          <option value="series">Series</option>
        </select>
        <textarea name="description" placeholder="Description" aria-label="Description" defaultValue={item?.description ?? ""} rows={4} className={input} />
        {field("cover_url", "Cover image URL")}
        {field("banner_url", "Banner image URL")}
        {field("trailer_url", "Trailer URL")}
        <input name="genres" placeholder="Genres (comma separated)" aria-label="Genres" defaultValue={item?.genres?.join(", ") ?? ""} className={input} />
        {field("year", "Year")}
        {field("total_episodes", "Total episodes")}\n        {field("tmdb_id", "TMDB ID (required for VidLink TV / Movie)")}\n        {field("season_number", "Season number (TV Series, default 1)") }
        <button className={button}>Save</button>
        {item && <Link href="/admin/anime" className="ml-3 text-sm font-semibold text-slate-400 hover:text-white">Cancel</Link>}
      </form>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search titles" aria-label="Search titles" className={input} />
        <button className={button}>Search</button>
      </form>
      <ul className="space-y-2">
        {list?.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#111827] p-4">
            <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">{a.title}</span>
            <Link href={`/admin/episodes?anime=${a.id}`} className="text-sm font-semibold text-rose-300 hover:text-white">Episodes</Link>
            <Link href={`/admin/anime?edit=${a.id}`} className="text-sm font-semibold text-slate-300 hover:text-white">Edit</Link>
            <form action={deleteAnime}>
              <input type="hidden" name="id" value={a.id} />
              <DeleteButton />
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
