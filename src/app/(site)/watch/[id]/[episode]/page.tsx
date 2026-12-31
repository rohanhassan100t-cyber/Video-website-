import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ListButton from "@/components/library/ListButton";
import Player, { type VideoSource } from "@/components/player/Player";
import { createPublicClient } from "@/lib/supabase/public";
import { getDetail } from "@/lib/anilist/browse";
import { createClient } from "@/lib/supabase/server";
import { resolveVideoApiSources, type VideoApiProvider } from "@/lib/video-api";

type Props = { params: Promise<{ id: string; episode: string }> };
type EpisodeRow = { id: number; number: number; title: string | null; video_url: string; subtitles: unknown };
type GlobalSlot = { id: number; label: string; url: string; enabled: boolean };
const defaultGlobalSlots: GlobalSlot[] = [
  { id: 1, label: "VidLink", url: "https://vidlink.pro/anime/{malId}/{episode}/{type}?fallback=true&autoplay=false", enabled: true },
  { id: 2, label: "Vidora", url: "https://vidora.ac/anime/{malId}/{episode}/{type}?fallback=true", enabled: true },
  { id: 3, label: "Kuroko Server 1", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=1", enabled: true },
  { id: 4, label: "Kuroko Server 2", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=2", enabled: true },
  { id: 5, label: "Custom source", url: "", enabled: false },
];

const load = cache(async (id: string, episode: string) => {
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,5}$/.test(episode)) notFound();
  const db = createPublicClient();
  const numericId = Number(id);
  const [byLocalId, byAniListId] = await Promise.all([
    db.from("anime").select("id,title,description,cover_url,anilist_id,total_episodes,media_type,tmdb_id,season_number").eq("id", numericId).maybeSingle(),
    db.from("anime").select("id,title,description,cover_url,anilist_id,total_episodes,media_type,tmdb_id,season_number").eq("anilist_id", numericId).maybeSingle(),
  ]);
  if (byLocalId.error || byAniListId.error) throw new Error("Database error");
  const anime = byLocalId.data ?? byAniListId.data;
  const anilistId = anime?.anilist_id ?? (!anime ? numericId : null);
  const detail = anilistId && anime?.media_type !== "movie" && anime?.media_type !== "series" ? await getDetail(Number(anilistId)).catch(() => null) : null;
  if (!anime && !detail) notFound();

  const localId = anime?.id ?? null;
  const episodeResult = localId
    ? await db.from("episodes").select("id,number,title,video_url,subtitles").eq("anime_id", localId).eq("is_active", true).order("number")
    : { data: [], error: null };
  if (episodeResult.error) throw new Error("Database error");
  const savedEpisodes = (episodeResult.data ?? []) as EpisodeRow[];
  const isMovie = anime?.media_type === "movie";
  const total = isMovie ? 1 : Math.min(Math.max(Number(anime?.total_episodes) || Number(detail?.episodes) || 0, ...savedEpisodes.map((e) => e.number), 1), 500);
  const episodes: EpisodeRow[] = Array.from({ length: total }, (_, i) => {
    const number = i + 1;
    return savedEpisodes.find((e) => e.number === number) ?? { id: -number, number, title: null, video_url: "", subtitles: [] };
  });
  const index = episodes.findIndex((e) => e.number === Number(episode));
  if (index < 0) notFound();
  const current = episodes[index];

  const [{ data: modeRow }, { data: globalRow }, { data: apiRow }, authClient] = await Promise.all([
    db.from("site_settings").select("value").eq("key", "personal_video_mode").maybeSingle(),
    db.from("site_settings").select("value").eq("key", "global_video_sources").maybeSingle(),
    db.from("site_settings").select("value").eq("key", "video_api_providers").maybeSingle(),
    createClient(),
  ]);
  const { data: userData } = await authClient.auth.getUser();
  const { data: isAdmin } = userData.user ? await authClient.rpc("is_admin") : { data: false };
  const canUsePrivateSources = modeRow?.value?.enabled === true || isAdmin === true;
  const sources: VideoSource[] = [];

  if (anime?.tmdb_id && anime.media_type === "movie") {
    sources.push({ id: 100, label: "VidLink Movies", video_url: `https://vidlink.pro/movie/${anime.tmdb_id}`, kind: "embed" });
    sources.push({ id: 110, label: "VidFast Movies", video_url: `https://vidfast.vc/movie/${anime.tmdb_id}`, kind: "embed" });
  } else if (anime?.tmdb_id && anime.media_type === "series") {
    const season = Math.max(1, Number(anime.season_number) || 1);
    sources.push({ id: 101, label: `VidLink TV Series (Season ${season})`, video_url: `https://vidlink.pro/tv/${anime.tmdb_id}/${season}/${current.number}`, kind: "embed" });
    sources.push({ id: 111, label: `VidFast TV Series (Season ${season})`, video_url: `https://vidfast.vc/tv/${anime.tmdb_id}/${season}/${current.number}`, kind: "embed" });
  }

  if (current.id > 0 && canUsePrivateSources) {
    const result = await authClient.from("episode_video_sources").select("id,label,video_url").eq("episode_id", current.id).eq("is_active", true).order("sort_order");
    if (result.error && result.error.code !== "42P01") throw new Error("Video source database error");
    sources.push(...((result.data ?? []) as VideoSource[]));
  }

  const savedSlots = (globalRow?.value?.slots ?? []) as GlobalSlot[];
  const slots = defaultGlobalSlots.map((fallback) => (() => { const saved = savedSlots.find((slot) => slot.id === fallback.id); return saved?.url?.trim() ? saved : fallback; })());
  if (detail?.idMal) {
    for (const slot of slots) {
      if (!slot.enabled || !slot.url) continue;
      for (const kind of ["sub", "dub"]) {
        let videoUrl = slot.url.replaceAll("{malId}", String(detail.idMal)).replaceAll("{anilistId}", String(detail.id)).replaceAll("{episode}", String(current.number)).replaceAll("{type}", kind);
        if (slot.id === 1 || slot.id === 2) {
          const fallbackUrl = `https://kuroko.cc/embed/ani/${detail.id}/${current.number}/${kind}?server=1`;
          const playerUrl = new URL(videoUrl);
          playerUrl.searchParams.set("fallback_url", fallbackUrl);
          videoUrl = playerUrl.toString();
        }
        sources.push({ id: 2000 + slot.id * 2 + (kind === "dub" ? 1 : 0), label: `${slot.label} (${kind === "sub" ? "Sub" : "Dub"})`, video_url: videoUrl, kind: "embed" });
      }
    }
  }
  if (detail?.idMal && !sources.some((source) => source.video_url.includes(`/anime/${detail.idMal}/${current.number}/`))) {
    for (const kind of ["sub", "dub"]) {
      sources.push({ id: kind === "sub" ? 2098 : 2099, label: `VidLink default (${kind === "sub" ? "Sub" : "Dub"})`, video_url: `https://vidlink.pro/anime/${detail.idMal}/${current.number}/${kind}?fallback=true&autoplay=false`, kind: "embed" });
    }
  }
  const apiProviders = (apiRow?.value?.providers ?? []) as VideoApiProvider[];
  if (detail) {
    const apiSources = await resolveVideoApiSources(apiProviders, { anilistId: detail.id, malId: detail.idMal ?? 0, episode: current.number });
    sources.push(...apiSources);
  }
  const record = anime ?? { id: numericId, title: detail!.title.english ?? detail!.title.romaji, description: detail!.description?.replace(/<[^>]*>/g, "") ?? "", cover_url: detail!.coverImage.extraLarge, anilist_id: detail!.id, total_episodes: detail!.episodes, media_type: null, tmdb_id: null, season_number: null };
  return { anime: record, episodes, index, sources };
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
  const href = (n: number) => `/watch/${id}/${n}`;
  const note = anime.media_type === "movie" ? "Movie" : `Episode ${current.number}`;

  return (
    <main className="grid gap-4 pt-16 lg:grid-cols-[1fr_20rem] lg:px-6">
      <div>
        <Player key={current.id} episodeId={current.id} url={current.video_url} sources={sources} subtitles={Array.isArray(current.subtitles) ? current.subtitles as { label: string; lang: string; url: string }[] : []} entry={{ key: String(id), href: href(current.number), title: anime.title, cover: anime.cover_url, note }} />
        <div className="space-y-3 p-4">
          <h1 className="text-xl font-bold">{anime.title}</h1>
          <p className="text-sm text-neutral-400">{current.title ? `${note}: ${current.title}` : note}</p>
          <div className="flex flex-wrap gap-2">
            {previous && <Link href={href(previous.number)} className="rounded bg-card px-4 py-2">Previous</Link>}
            {next && <Link href={href(next.number)} className="rounded bg-brand px-4 py-2">Next</Link>}
            <ListButton item={{ href: `/anime/${anime.anilist_id ?? id}`, title: anime.title, cover: anime.cover_url }} />
          </div>
          <p className="text-sm text-neutral-300">{anime.description}</p>
        </div>
      </div>
      {anime.media_type !== "movie" && <aside className="px-4 lg:px-0">
        <h2 className="mb-2 font-bold">Episodes</h2>
        <ul className="max-h-96 space-y-2 overflow-y-auto">
          {episodes.map((e) => (
            <li key={e.number}>
              <Link href={href(e.number)} aria-current={e.number === current.number ? "page" : undefined} className={`flex items-center justify-between gap-2 rounded px-3 py-2 text-sm ${e.number === current.number ? "bg-brand" : "bg-card"}`}>
                <span>{e.number}. {e.title ?? "Episode"}</span>
                <span className="text-xs opacity-70">{e.video_url || sources.length ? "Video source" : "No source configured"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>}
    </main>
  );
}
