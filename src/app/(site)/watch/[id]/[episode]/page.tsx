import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ListButton from "@/components/library/ListButton";
import Player, { type VideoSource } from "@/components/player/Player";
import { createPublicClient } from "@/lib/supabase/public";
import { getDetail } from "@/lib/anilist/browse";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string; episode: string }> };
type EpisodeRow = {
  id: number;
  number: number;
  title: string | null;
  video_url: string;
  subtitles: unknown;
};

const load = cache(async (id: string, episode: string) => {
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,5}$/.test(episode)) notFound();
  const db = createPublicClient();
  const [anime, episodeResult] = await Promise.all([
    db.from("anime").select("id,title,description,cover_url,anilist_id,total_episodes").eq("id", Number(id)).maybeSingle(),
    db.from("episodes").select("id,number,title,video_url,subtitles").eq("anime_id", Number(id)).eq("is_active", true).order("number"),
  ]);
  if (anime.error || episodeResult.error) throw new Error("Database error");
  if (!anime.data) notFound();

  const savedEpisodes = (episodeResult.data ?? []) as EpisodeRow[];
  const total = Math.max(
    Number(anime.data.total_episodes) || 0,
    ...savedEpisodes.map((item) => item.number),
  );
  const episodeCount = Math.min(Math.max(total, 0), 500);
  const episodes: EpisodeRow[] = Array.from({ length: episodeCount }, (_, index) => {
    const number = index + 1;
    return savedEpisodes.find((item) => item.number === number) ?? {
      id: -number,
      number,
      title: null,
      video_url: "",
      subtitles: [],
    };
  });
  const index = episodes.findIndex((e) => e.number === Number(episode));
  if (index < 0) notFound();
  const current = episodes[index];

  const [{ data: modeRow }, authClient] = await Promise.all([
    db.from("site_settings").select("value").eq("key", "personal_video_mode").maybeSingle(),
    createClient(),
  ]);
  const { data: userData } = await authClient.auth.getUser();
  const { data: isAdmin } = userData.user
    ? await authClient.rpc("is_admin")
    : { data: false };
  const personalModeEnabled = modeRow?.value?.enabled === true;
  let sources: VideoSource[] = [];

  if (current.id > 0 && (personalModeEnabled || isAdmin === true)) {
    const result = await authClient
      .from("episode_video_sources")
      .select("id,label,video_url")
      .eq("episode_id", current.id)
      .eq("is_active", true)
      .order("sort_order");
    if (result.error && result.error.code !== "42P01") throw new Error("Video source database error");
    sources = (result.data ?? []) as VideoSource[];

    if (anime.data.anilist_id) {
      const detail = await getDetail(Number(anime.data.anilist_id)).catch(() => null);
      if (detail?.idMal) {
        const malId = detail.idMal;
        const episodeNumber = current.number;
        sources.push(
          { id: -1001, label: "VidLink Anime (Sub)", video_url: `https://vidlink.pro/anime/${malId}/${episodeNumber}/sub?fallback=true&autoplay=false` },
          { id: -1002, label: "VidLink Anime (Dub)", video_url: `https://vidlink.pro/anime/${malId}/${episodeNumber}/dub?fallback=true&autoplay=false` },
        );
      }
    }
  }
  return { anime: anime.data, episodes, index, sources };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, episode } = await params;
  const data = await load(id, episode);
  return { title: `${data.anime.title} - Episode ${episode}` };
}

export default async function WatchPage({ params }: Props) {
  const { id, episode } = await params;
  const { anime, episodes, index, sources } = await load(id, episode);
  const current = episodes[index];
  const previous = episodes[index - 1];
  const next = episodes[index + 1];
  const href = (n: number) => `/watch/${anime.id}/${n}`;
  const note = `Episode ${current.number}`;

  return (
    <main className="grid gap-4 pt-16 lg:grid-cols-[1fr_20rem] lg:px-6">
      <div>
        <Player key={current.id} episodeId={current.id} url={current.video_url} sources={sources} subtitles={Array.isArray(current.subtitles) ? current.subtitles as { label: string; lang: string; url: string }[] : []} entry={{ key: String(anime.id), href: href(current.number), title: anime.title, cover: anime.cover_url, note }} />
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
            <li key={e.number}>
              <Link href={href(e.number)} aria-current={e.number === current.number ? "page" : undefined} className={`flex items-center justify-between gap-2 rounded px-3 py-2 text-sm ${e.number === current.number ? "bg-brand" : "bg-card"}`}>
                <span>{e.number}. {e.title ?? "Episode"}</span>
                <span className="text-xs opacity-70">{e.video_url ? "Video source" : "Video not available"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
