import type { Metadata } from "next";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Movies" };

export default async function MoviesPage() {
  const { data, error } = await createPublicClient().from("anime").select("id,title,description,cover_url,year,tmdb_id").eq("media_type", "movie").order("created_at", { ascending: false }).limit(100);
  return (
    <main className="min-h-screen px-4 pb-10 pt-20 md:px-10">
      <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.25em] text-brand">VidBinge Cinema</p><h1 className="mt-2 text-3xl font-black">Movies</h1><p className="mt-2 text-sm text-neutral-400">Discover movies and choose a video source on the watch page.</p></div>
      {error && <p className="text-sm text-red-300">Movies could not be loaded right now.</p>}
      {!error && !data?.length && <p className="rounded-xl bg-card p-5 text-sm text-neutral-400">No movies have been added yet. Add a Movie from Admin and enter its TMDB ID to enable the players.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
        {data?.map((movie) => <Link key={movie.id} href={`/watch/${movie.id}/1`} className="group min-w-0"><div className="aspect-[2/3] overflow-hidden rounded-lg bg-card">{movie.cover_url && <img src={movie.cover_url} alt={movie.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />}</div><h2 className="mt-2 line-clamp-2 text-sm font-semibold">{movie.title}</h2><p className="mt-1 text-xs text-neutral-500">{movie.year ?? "Movie"}</p></Link>)}
      </div>
    </main>
  );
}
