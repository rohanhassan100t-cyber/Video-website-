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
type EpisodeRow = { id: number; number: number; title: string | null; video_url: string; subtitles: unknown; thumbnail_url?: string | null };
type GlobalSlot = { id: number; label: string; url: string; enabled: boolean };
const defaultGlobalSlots: GlobalSlot[] = [
  { id: 1, label: "Server 1", url: "https://vidlink.pro/anime/{malId}/{episode}/{type}?fallback=true&autoplay=false", enabled: true },
  { id: 2, label: "Server 2", url: "https://vidora.ac/anime/{malId}/{episode}/{type}?fallback=true", enabled: true },
  { id: 3, label: "Server 3", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=1", enabled: true },
  { id: 4, label: "Server 4", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=2", enabled: true },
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
    ? await db.from("episodes").select("id,number,title,video_url,subtitles,thumbnail_url").eq("anime_id", localId).eq("is_active", true).order("number")
    : { data: [], error: null };
  if (episodeResult.error) throw new Error("Database error");
  const savedEpisodes = (episodeResult.data ?? []) as EpisodeRow[];
  const isMovie = anime?.media_type === "movie";
  const total = isMovie ? 1 : Math.min(Math.max(Number(anime?.total_episodes) || Number(detail?.episodes) || 0, ...savedEpisodes.map((e) => e.number), 1), 500);
  const episodes: EpisodeRow[] = Array.from({ length: total }, (_, i) => {
    const number = i + 1;
    return savedEpisodes.find((e) => e.number === number) ?? { id: -number, number, title: null, video_url: "", subtitles: [], thumbnail_url: null };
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
    sources.push({ id: 101, label: "Server 1", video_url: `https://vidlink.pro/tv/${anime.tmdb_id}/${season}/${current.number}`, kind: "embed" });
    sources.push({ id: 111, label: "Server 2", video_url: `https://vidfast.vc/tv/${anime.tmdb_id}/${season}/${current.number}`, kind: "embed" });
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
    <main className="mx-auto max-w-7xl space-y-5 px-3 pb-10 pt-16 sm:px-5">
      <Player key={current.id} episodeId={current.id} url={current.video_url} sources={sources} subtitles={Array.isArray(current.subtitles) ? current.subtitles as { label: string; lang: string; url: string }[] : []} entry={{ key: String(id), href: href(current.number), title: anime.title, cover: anime.cover_url, note }} />
      <section className="space-y-3 rounded-xl bg-card/70 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><h1 className="truncate text-lg font-bold sm:text-2xl">{anime.title}</h1><p className="mt-1 text-sm text-neutral-400">{current.title ? `Episode ${current.number} · ${current.title}` : note}</p></div>
          <div className="flex shrink-0 gap-2">
            {previous && <Link href={href(previous.number)} className="rounded-lg bg-neutral-800 px-3 py-2 text-sm font-medium">Previous</Link>}
            {next && <Link href={href(next.number)} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold">Next Episode</Link>}
            <ListButton item={{ href: `/anime/${anime.anilist_id ?? id}`, title: anime.title, cover: anime.cover_url }} />
          </div>
        </div>
        {anime.description && <p className="line-clamp-3 text-sm leading-6 text-neutral-400">{anime.description}</p>}
      </section>
      {anime.media_type !== "movie" && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3"><div><h2 className="text-xl font-bold">Episodes</h2><p className="mt-1 text-xs text-neutral-400">{episodes.length} episodes in catalogue</p></div><span className="rounded-md bg-card px-3 py-2 text-xs font-semibold text-neutral-300">Episode {current.number} of {episodes.length}</span></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {episodes.map((e) => (
              <Link key={e.number} href={href(e.number)} aria-current={e.number === current.number ? "page" : undefined} className={`group overflow-hidden rounded-xl border transition-colors ${e.number === current.number ? "border-brand bg-brand/10" : "border-white/10 bg-card hover:border-white/30"}`}>
                <div className="relative aspect-video overflow-hidden bg-neutral-900">
                  {e.thumbnail_url ? <img src={e.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /> : <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950"><span className="text-3xl font-black text-white/20">{String(e.number).padStart(2, "0")}</span></div>}
                  <span className="absolute left-2 top-2 rounded bg-black/75 px-2 py-1 text-[10px] font-bold tracking-wide text-white">EP {String(e.number).padStart(2, "0")}</span>
                  {e.number === current.number && <span className="absolute bottom-2 right-2 rounded bg-brand px-2 py-1 text-[10px] font-bold text-white">NOW PLAYING</span>}
                </div>
                <div className="space-y-1 p-3"><p className="line-clamp-1 text-sm font-semibold">{e.title ?? `Episode ${e.number}`}</p><p className="text-xs text-neutral-500">Episode {e.number}</p></div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
