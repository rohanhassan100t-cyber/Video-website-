import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ListButton from "@/components/library/ListButton";
import Player from "@/components/player/Player";
import { createPublicClient } from "@/lib/supabase/public";

type Props = { params: Promise<{ id: string; episode: string }> };

const load = cache(async (id: string, episode: string) => {
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,5}$/.test(episode)) notFound();
  const db = createPublicClient();
  const [anime, episodes] = await Promise.all([
    db.from("anime").select("id,title,description,cover_url").eq("id", Number(id)).maybeSingle(),
    db.from("episodes").select("id,number,title,video_url,subtitles").eq("anime_id", Number(id)).eq("is_active", true).order("number"),
  ]);
  if (anime.error || episodes.error) throw new Error("Database error");
  const index = episodes.data.findIndex((e) => e.number === Number(episode));
  if (!anime.data || index < 0) notFound();
  return { anime: anime.data, episodes: episodes.data, index };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, episode } = await params;
  const data = await load(id, episode);
  return { title: `${data.anime.title} - Episode ${episode}` };
}

export default async function WatchPage({ params }: Props) {
  const { id, episode } = await params;
  const { anime, episodes, index } = await load(id, episode);
  const current = episodes[index];
  const previous = episodes[index - 1];
  const next = episodes[index + 1];
  const href = (n: number) => `/watch/${anime.id}/${n}`;
  const note = `Episode ${current.number}`;

  return (
    <main className="grid gap-4 pt-16 lg:grid-cols-[1fr_20rem] lg:px-6">
      <div>
        <Player key={current.id} episodeId={current.id} url={current.video_url} subtitles={Array.isArray(current.subtitles) ? current.subtitles : []} entry={{ key: String(anime.id), href: href(current.number), title: anime.title, cover: anime.cover_url, note }} />
        <div className="space-y-3 p-4">
          <h1 className="text-xl font-bold">{anime.title}</h1>
          <p className="text-sm text-neutral-400">{current.title ? `${note}: ${current.title}` : note}</p>
          <div className="flex flex-wrap gap-2">
            {previous && <Link href={href(previous.number)} className="rounded bg-card px-4 py-2">Previous</Link>}
            {next && <Link href={href(next.number)} className="rounded bg-brand px-4 py-2">Next</Link>}
            <ListButton item={{ href: href(1), title: anime.title, cover: anime.cover_url }} />
          </div>
          <p className="text-sm text-neutral-300">{anime.description}</p>
        </div>
      </div>
      <aside className="px-4 lg:px-0">
        <h2 className="mb-2 font-bold">Episodes</h2>
        <ul className="max-h-96 space-y-2 overflow-y-auto">
          {episodes.map((e) => (
            <li key={e.id}>
              <Link href={href(e.number)} aria-current={e.id === current.id ? "page" : undefined} className={`block rounded px-3 py-2 text-sm ${e.id === current.id ? "bg-brand" : "bg-card"}`}>
                {e.number}. {e.title ?? "Episode"}
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
