import Link from "next/link";
import { deleteAnime, importAnime, saveAnime } from "@/actions/admin";
import DeleteButton from "@/components/admin/DeleteButton";
import { requireAdmin } from "@/lib/auth";

const input = "w-full rounded bg-neutral-800 px-3 py-2";
const button = "rounded bg-brand px-4 py-2 font-semibold";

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
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      {msg && <p role="status" className="rounded bg-card p-3">{msg}</p>}
      <form action={importAnime} className="flex gap-2">
        <input name="anilist_id" inputMode="numeric" required placeholder="AniList ID" aria-label="AniList ID" className={input} />
        <button className={button}>Import</button>
      </form>
      <form key={item?.id ?? "new"} action={saveAnime} className="space-y-2 rounded-lg bg-card p-4">
        <h2 className="font-bold">{item ? "Edit title" : "Add title"}</h2>
        <input type="hidden" name="id" value={item?.id ?? ""} />
        {field("title", "Title")}
        <select name="media_type" aria-label="Type" defaultValue={item?.media_type ?? "anime"} className={input}>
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
        {field("total_episodes", "Total episodes")}
        <button className={button}>Save</button>
        {item && <Link href="/admin/anime" className="ml-3 text-sm">Cancel</Link>}
      </form>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search titles" aria-label="Search titles" className={input} />
        <button className={button}>Search</button>
      </form>
      <ul className="space-y-2">
        {list?.map((a) => (
          <li key={a.id} className="flex items-center gap-2 rounded bg-card p-3">
            <span className="flex-1 truncate">{a.title}</span>
            <Link href={`/admin/episodes?anime=${a.id}`} className="text-sm text-brand">Episodes</Link>
            <Link href={`/admin/anime?edit=${a.id}`} className="text-sm">Edit</Link>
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
