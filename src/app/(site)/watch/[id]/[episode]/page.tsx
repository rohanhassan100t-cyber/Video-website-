import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ListButton from "@/components/library/ListButton";
import Player, { type VideoSource } from "@/components/player/Player";
import EpisodeSelector from "@/components/player/EpisodeSelector";
import { createPublicClient } from "@/lib/supabase/public";
import { getDetail } from "@/lib/anilist/browse";
import { createClient } from "@/lib/supabase/server";
import { resolveVideoApiSources, type VideoApiProvider } from "@/lib/video-api";

type Props = { params: Promise<{ id: string; episode: string }> };
type EpisodeRow = { id: number; number: number; title: string | null; video_url: string; subtitles: unknown; thumbnail_url?: string | null; intro_start_seconds?: number | null; intro_end_seconds?: number | null; outro_start_seconds?: number | null; outro_end_seconds?: number | null; seo_slug?: string | null; meta_title?: string | null; meta_description?: string | null; og_image_url?: string | null; canonical_url?: string | null; thumbnail_alt?: string | null };
type GlobalSlot = { id: number; label: string; url: string; enabled: boolean };
const defaultGlobalSlots: GlobalSlot[] = [
  { id: 1, label: "Server 1", url: "https://vidlink.pro/anime/{malId}/{episode}/{type}?fallback=true&autoplay=false", enabled: true },
  { id: 2, label: "Server 2", url: "https://vidora.ac/anime/{malId}/{episode}/{type}?fallback=true", enabled: true },
  { id: 3, label: "Server 3", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=1", enabled: true },
  { id: 4, label: "Server 4", url: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/{type}?server=2", enabled: true },
  { id: 5, label: "Custom source", url: "", enabled: false },
];

const load = cache(async (id: string, episode: string) => {
  if (!/^[a-z0-9-]{1,160}$/i.test(id) || !/^\d{1,5}$/.test(episode)) notFound();
  const db = createPublicClient();
  const numericId = Number(id);
  type AnimeRow = { id: number; title: string; description: string | null; cover_url: string | null; anilist_id: number | null; total_episodes: number | null; media_type: string | null; tmdb_id?: number | null; season_number?: number | null; seo_slug?: string | null; meta_title?: string | null; meta_description?: string | null; og_image_url?: string | null; canonical_url?: string | null; cover_alt?: string | null };
  const fullAnimeFields = "id,title,description,cover_url,anilist_id,total_episodes,media_type,tmdb_id,season_number,seo_slug,meta_title,meta_description,og_image_url,canonical_url,cover_alt";
  const coreAnimeFields = "id,title,description,cover_url,anilist_id,total_episodes,media_type";
  const findAnime = async (column: "id" | "anilist_id" | "seo_slug", value: number | string): Promise<AnimeRow | null> => {
    const full = await db.from("anime").select(fullAnimeFields).eq(column, value).maybeSingle();
    if (!full.error) return (full.data as AnimeRow | null) ?? null;
    // SEO/TMDB columns are optional enhancements. Older databases must still be able to serve episodes.
    if (column === "seo_slug") return null;
    const core = await db.from("anime").select(coreAnimeFields).eq(column, value).maybeSingle();
    if (core.error) throw new Error(`Anime lookup failed (${core.error.code})`);
    return (core.data as AnimeRow | null) ?? null;
  };
  const [byLocalId, byAniListId, bySlug] = await Promise.all([
    Number.isInteger(numericId) && numericId > 0 ? findAnime("id", numericId) : Promise.resolve(null),
    Number.isInteger(numericId) && numericId > 0 ? findAnime("anilist_id", numericId) : Promise.resolve(null),
    findAnime("seo_slug", id),
  ]);
  const anime = byLocalId ?? byAniListId ?? bySlug;
  const anilistId = anime?.anilist_id ?? (!anime && numericId > 0 ? numericId : null);
  const detail = anilistId && anime?.media_type !== "movie" && anime?.media_type !== "series" ? await getDetail(Number(anilistId)).catch(() => null) : null;
  if (!anime && !detail) notFound();

  const localId = anime?.id ?? null;
  let episodeRows: EpisodeRow[] = [];
  if (localId) {
    const enhancedEpisodes = await db.from("episodes").select("id,number,title,video_url,subtitles,thumbnail_url,intro_start_seconds,intro_end_seconds,outro_start_seconds,outro_end_seconds,seo_slug,meta_title,meta_description,og_image_url,canonical_url,thumbnail_alt").eq("anime_id", localId).eq("is_active", true).order("number");
    if (!enhancedEpisodes.error) {
      episodeRows = (enhancedEpisodes.data ?? []) as EpisodeRow[];
    } else {
      // Keep playback working if optional player/SEO migrations have not been applied yet.
      const basicEpisodes = await db.from("episodes").select("id,number,title,video_url,subtitles,thumbnail_url").eq("anime_id", localId).eq("is_active", true).order("number");
      if (basicEpisodes.error) throw new Error(`Episode lookup failed (${basicEpisodes.error.code})`);
      episodeRows = (basicEpisodes.data ?? []) as EpisodeRow[];
    }
  }
  const savedEpisodes = episodeRows;
  const isMovie = anime?.media_type === "movie";
  const total = isMovie ? 1 : Math.min(Math.max(Number(anime?.total_episodes) || Number(detail?.episodes) || 0, ...savedEpisodes.map((e) => e.number), 1), 500);
  const episodes: EpisodeRow[] = Array.from({ length: total }, (_, i) => {
    const number = i + 1;
    return savedEpisodes.find((e) => e.number === number) ?? { id: -number, number, title: null, video_url: "", subtitles: [], thumbnail_url: null, intro_start_seconds: null, intro_end_seconds: null, outro_start_seconds: null, outro_end_seconds: null, seo_slug: null, meta_title: null, meta_description: null, og_image_url: null, canonical_url: null, thumbnail_alt: null };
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

  // Kuroko documents AniList-ID embeds and two independent stream servers.
  // Put both servers first so the player can fail over without relying on MAL IDs.
  if (detail?.id) {
    for (const kind of ["sub", "dub"] as const) {
      const languageLabel = kind === "sub" ? "Sub" : "Dub";
      sources.push({
        id: kind === "sub" ? 1900 : 1901,
        label: `Kuroko Server 1 (${languageLabel})`,
        video_url: `https://kuroko.cc/embed/ani/${detail.id}/${current.number}/${kind}?server=1`,
        kind: "embed",
      });
      sources.push({
        id: kind === "sub" ? 1902 : 1903,
        label: `Kuroko Server 2 (${languageLabel})`,
        video_url: `https://kuroko.cc/embed/ani/${detail.id}/${current.number}/${kind}?server=2`,
        kind: "embed",
      });
    }

    // Aniweeb exposes an episode-specific server directory. Only add servers
    // that its live API confirms are available for this exact episode/track.
    for (const kind of ["sub", "dub"] as const) {
      try {
        const response = await fetch(
          `https://api.aniweeb.net/servers/ani/${detail.id}/${current.number}?track=${kind}`,
          { cache: "no-store", signal: AbortSignal.timeout(6000), headers: { Accept: "application/json" } },
        );
        if (!response.ok) continue;
        const payload = await response.json() as {
          servers?: { server: number; name?: string; embed: string }[];
        };
        for (const server of payload.servers ?? []) {
          if (!server.embed || !Number.isFinite(server.server)) continue;
          sources.push({
            id: 30000 + server.server * 10 + (kind === "dub" ? 1 : 0),
            label: `Aniweeb ${server.name || `Server ${server.server}`} (${kind === "sub" ? "Sub" : "Dub"})`,
            video_url: new URL(server.embed, "https://api.aniweeb.net").toString(),
            kind: "embed",
          });
        }
      } catch {
        // Keep other documented sources available if this directory is down.
      }
    }
  }

  if (anime?.tmdb_id && anime.media_type === "movie") {
    sources.push({ id: 100, label: "VidLink Movies", video_url: `https://vidlink.pro/movie/${anime.tmdb_id}`, kind: "embed" });
    sources.push({ id: 110, label: "VidFast Movies", video_url: `https://vidfast.vc/movie/${anime.tmdb_id}`, kind: "embed" });
  } else if (anime?.tmdb_id && anime.media_type === "series") {
    const season = Math.max(1, Number(anime.season_number) || 1);
    sources.push({ id: 101, label: "Server 1", video_url: `https://vidlink.pro/tv/${anime.tmdb_id}/${season}/${current.number}`, kind: "embed" });
    sources.push({ id: 111, label: "Server 2", video_url: `https://vidfast.vc/tv/${anime.tmdb_id}/${season}/${current.number}`, kind: "embed" });
  }

  if (current.id > 0 && canUsePrivateSources) {
    const result = await authClient.from("episode_video_sources").select("id,label,video_url,embed_url,stream_url,download_url").eq("episode_id", current.id).eq("is_active", true).order("sort_order");
    if (result.error && result.error.code !== "42P01") throw new Error("Video source database error");
    sources.push(...((result.data ?? []).map((row) => ({ id: row.id, label: row.embed_url || row.stream_url ? `${row.label} (Sub)` : row.label, video_url: row.embed_url || row.stream_url || row.video_url, kind: row.embed_url ? "embed" as const : undefined, download_url: row.download_url || undefined })) as VideoSource[]));
  }

  const savedSlots = (globalRow?.value?.slots ?? []) as GlobalSlot[];
  const slots = defaultGlobalSlots.map((fallback) => (() => { const saved = savedSlots.find((slot) => slot.id === fallback.id); return saved?.url?.trim() ? saved : fallback; })());
  if (detail?.idMal) {
    for (const slot of slots) {
      if (!slot.enabled || !slot.url) continue;
      for (const kind of ["sub", "dub"]) {
        let videoUrl = slot.url.replaceAll("{malId}", String(detail.idMal)).replaceAll("{anilistId}", String(detail.id)).replaceAll("{episode}", String(current.number)).replaceAll("{type}", kind);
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
  const record = anime ?? { id: numericId, seo_slug: null, meta_title: null, meta_description: null, og_image_url: null, canonical_url: null, cover_alt: null, title: detail!.title.english ?? detail!.title.romaji, description: detail!.description?.replace(/<[^>]*>/g, "") ?? "", cover_url: detail!.coverImage.extraLarge, anilist_id: detail!.id, total_episodes: detail!.episodes, media_type: null, tmdb_id: null, season_number: null };
  return { anime: record, episodes, index, sources };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, episode } = await params;
  const data = await load(id, episode);
  const current = data.episodes[data.index];
  const title = current.meta_title || data.anime.meta_title || `${data.anime.title} - Episode ${episode}`;
  const description = current.meta_description || data.anime.meta_description || data.anime.description || `Watch ${data.anime.title} episode ${episode}.`;
  const image = current.og_image_url || data.anime.og_image_url || data.anime.cover_url;
  return { title, description, alternates: { canonical: current.canonical_url || data.anime.canonical_url || `https://video-website-nu.vercel.app/watch/${data.anime.seo_slug || id}/${episode}` },
    openGraph: { title, description, images: image ? [image] : [] }, twitter: { card: "summary_large_image", title, description, images: image ? [image] : [] } };
}

export default async function WatchPage({ params }: Props) {
  const { id, episode } = await params;
  const { anime, episodes, index, sources } = await load(id, episode);
  const current = episodes[index];
  const previous = episodes[index - 1];
  const next = episodes[index + 1];
  const href = (n: number) => `/anime/${id}/episode-${n}`;
  const note = anime.media_type === "movie" ? "Movie" : `Episode ${current.number}`;

  const episodeJsonLd = { "@context": "https://schema.org", "@type": "TVEpisode", name: current.meta_title || current.title || `${anime.title} Episode ${current.number}`, episodeNumber: current.number, partOfSeries: { "@type": "TVSeries", name: anime.title }, image: current.og_image_url || current.thumbnail_url || anime.cover_url, description: current.meta_description || current.title || `Episode ${current.number} of ${anime.title}`, url: current.canonical_url || `https://video-website-nu.vercel.app/watch/${anime.seo_slug || id}/${episode}` };
  return (
    <main className="mx-auto max-w-7xl space-y-5 px-3 pb-10 pt-16 sm:px-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(episodeJsonLd).replace(/</g, "\\\\u003c") }} />
      <Player key={current.id} animeId={anime.id} episodeId={current.id} episodeNumber={current.number} url={current.video_url} sources={sources} subtitles={Array.isArray(current.subtitles) ? current.subtitles as { label: string; lang: string; url: string }[] : []} nextEpisodeUrl={next ? href(next.number) : undefined} introStart={current.intro_start_seconds} introEnd={current.intro_end_seconds} outroStart={current.outro_start_seconds} outroEnd={current.outro_end_seconds} entry={{ key: String(anime.id), href: href(current.number), title: anime.title, cover: anime.cover_url, note }} />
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
        <EpisodeSelector episodes={episodes} currentNumber={current.number} hrefBase={`/anime/${id}`} />
      )}
    </main>
  );
}
