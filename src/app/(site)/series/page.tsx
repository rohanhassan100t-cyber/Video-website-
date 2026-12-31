import type { Metadata } from "next";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "TV Series" };

export default async function SeriesPage() {
  const { data, error } = await createPublicClient().from("anime").select("id,title,description,cover_url,year,tmdb_id,season_number").eq("media_type", "series").order("created_at", { ascending: false }).limit(100);
  return (
    <main className="min-h-screen px-4 pb-10 pt-20 md:px-10">
      <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.25em] text-brand">VidBinge Television</p><h1 className="mt-2 text-3xl font-black">TV Series</h1><p className="mt-2 text-sm text-neutral-400">Browse series, seasons and episodes.</p></div>
      {error && <p className="text-sm text-red-300">TV Series could not be loaded right now.</p>}
      {!error && !data?.length && <p className="rounded-xl bg-card p-5 text-sm text-neutral-400">No TV series have been added yet. Add a Series from Admin and enter its TMDB ID, season number and episode count.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
        {data?.map((show) => <Link key={show.id} href={`/watch/${show.id}/1`} className="group min-w-0"><div className="aspect-[2/3] overflow-hidden rounded-lg bg-card">{show.cover_url && <img src={show.cover_url} alt={show.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />}</div><h2 className="mt-2 line-clamp-2 text-sm font-semibold">{show.title}</h2><p className="mt-1 text-xs text-neutral-500">{show.year ?? "TV Series"} · Season {show.season_number ?? 1}</p></Link>)}
      </div>
    </main>
  );
}
