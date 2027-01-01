"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDetail } from "@/lib/anilist/browse";
import { getTmdbArtwork } from "@/lib/tmdb";
import { requireAdmin } from "@/lib/auth";

const link = z.url({ protocol: /^https?$/ });
const optionalLink = z.union([z.literal("").transform(() => null), link]);
const optionalText = z.string().trim().transform((v) => v || null);
const optionalInt = z.union([z.literal("").transform(() => null), z.coerce.number().int().min(0)]);
const optionalSeoText = optionalText.optional().default(null);
const slugValue = z.string().trim().max(160).transform((v) => v.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || null).optional().default("");

const animeSchema = z.object({
  title: z.string().trim().min(1),
  media_type: z.enum(["anime", "movie", "series"]),
  fan_dub: z.enum(["true", "false"]).transform((v) => v === "true"),
  description: optionalText,
  cover_url: optionalLink,
  banner_url: optionalLink,
  trailer_url: optionalLink,
  genres: z.string().transform((v) => v.split(",").map((g) => g.trim()).filter(Boolean)),
  year: optionalInt,
  total_episodes: optionalInt,
  tmdb_id: optionalInt,
  season_number: z.union([z.literal("").transform(() => 1), z.coerce.number().int().min(1).max(100)]),
  seo_slug: slugValue,
  meta_title: optionalSeoText,
  meta_description: optionalSeoText,
  og_image_url: optionalLink.optional().default(null),
  canonical_url: optionalLink.optional().default(null),
  cover_alt: optionalSeoText,
});

const episodeSchema = z.object({
  anime_id: z.coerce.number().int().positive(),
  number: z.coerce.number().int().positive(),
  title: optionalText,
  video_url: link,
  thumbnail_url: optionalLink,
  duration: optionalInt,
  intro_start_seconds: optionalInt.optional().default(null),
  intro_end_seconds: optionalInt.optional().default(null),
  outro_start_seconds: optionalInt.optional().default(null),
  outro_end_seconds: optionalInt.optional().default(null),
  seo_slug: slugValue,
  meta_title: optionalSeoText,
  meta_description: optionalSeoText,
  og_image_url: optionalLink.optional().default(null),
  canonical_url: optionalLink.optional().default(null),
  thumbnail_alt: optionalSeoText,
});

function done(path: string, message: string): never {
  revalidatePath("/");
  revalidatePath("/admin/sources");
  revalidatePath("/watch");
  redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(message)}`);
}

export async function saveAnime(form: FormData) {
  const db = await requireAdmin();
  const parsed = animeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) done("/admin/anime", "Check the form: title and links");
  const id = Number(form.get("id"));
  const row = { ...parsed.data, seo_slug: parsed.data.seo_slug || parsed.data.title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") };
  const { error } = id ? await db.from("anime").update(row).eq("id", id) : await db.from("anime").insert(row);
  done("/admin/anime", error ? error.message : "Saved");
}

export async function importAnime(form: FormData) {
  const db = await requireAdmin();
  const id = Number(form.get("anilist_id"));
  if (!Number.isInteger(id) || id < 1) done("/admin/anime", "Enter a valid AniList ID");
  const m = await getDetail(id).catch(() => null);
  if (!m) done("/admin/anime", "AniList import failed");
  const tmdbArtwork = await getTmdbArtwork(m.title.english ?? m.title.romaji, m.seasonYear).catch(() => null);
  const { error } = await db.from("anime").upsert(
    {
      anilist_id: m.id,
      title: m.title.english ?? m.title.romaji,
      seo_slug: (m.title.english ?? m.title.romaji).toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      title_english: m.title.english,
      description: m.description?.replace(/<[^>]*>/g, "") ?? null,
      cover_url: m.coverImage.extraLarge || tmdbArtwork?.posterUrl || null,
      banner_url: m.bannerImage || tmdbArtwork?.backdropUrl || null,
      genres: m.genres,
      year: m.seasonYear,
      format: m.format,
      status: m.status,
      studio: m.studios.nodes[0]?.name ?? null,
      score: m.averageScore,
      total_episodes: m.episodes,
      trailer_url: m.trailer?.site === "youtube" ? `https://www.youtube.com/watch?v=${m.trailer.id}` : null,
    },
    { onConflict: "anilist_id" },
  );
  done("/admin/anime", error ? error.message : "Imported");
}

export async function deleteAnime(form: FormData) {
  const db = await requireAdmin();
  const { error } = await db.from("anime").delete().eq("id", Number(form.get("id")));
  done("/admin/anime", error ? error.message : "Deleted");
}

export async function saveEpisode(form: FormData) {
  const db = await requireAdmin();
  const path = `/admin/episodes?anime=${Number(form.get("anime_id"))}`;
  const parsed = episodeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) done(path, "Check the number and links");
  const subtitles = String(form.get("subtitles") ?? "")
    .split("\n")
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter(([label, lang, url]) => label && lang && link.safeParse(url).success)
    .map(([label, lang, url]) => ({ label, lang, url }));
  const row = { ...parsed.data, seo_slug: parsed.data.seo_slug || `episode-${parsed.data.number}`, subtitles };
  const id = Number(form.get("id"));
  const { error } = id ? await db.from("episodes").update(row).eq("id", id) : await db.from("episodes").insert(row);
  done(path, error ? error.message : "Saved");
}

export async function bulkEpisodes(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const path = `/admin/episodes?anime=${animeId}`;
  const lines = String(form.get("lines") ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  const rows = lines.map((line) => {
    const [number, title, ...url] = line.split("|").map((part) => part.trim());
    return episodeSchema.safeParse({ anime_id: animeId, number, title, video_url: url.join("|"), thumbnail_url: "", duration: "" });
  });
  const bad = rows.findIndex((r) => !r.success);
  if (!rows.length || bad >= 0) done(path, `Check line ${bad + 1}`);
  const { error } = await db.from("episodes").upsert(
    rows.map((r) => ({ anime_id: animeId, number: r.data!.number, title: r.data!.title, video_url: r.data!.video_url, seo_slug: r.data!.seo_slug || `episode-${r.data!.number}` })),
    { onConflict: "anime_id,number" },
  );
  done(path, error ? error.message : `${rows.length} episodes saved`);
}

const videoSourceSchema = z.object({
  episode_id: z.coerce.number().int().positive(),
  label: z.string().trim().min(1).max(60),
  video_url: link,
  sort_order: z.coerce.number().int().min(0).default(0),
});

export async function saveVideoSource(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const parsed = videoSourceSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) done(`/admin/episodes?anime=${animeId}`, "Check source name and URL");
  const { error } = await db.from("episode_video_sources").insert(parsed.data);
  done(`/admin/episodes?anime=${animeId}`, error ? error.message : "Video source added");
}

export async function deleteVideoSource(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const { error } = await db.from("episode_video_sources").delete().eq("id", Number(form.get("source_id")));
  done(`/admin/episodes?anime=${animeId}`, error ? error.message : "Video source deleted");
}

export async function toggleEpisode(form: FormData) {
  const db = await requireAdmin();
  const { error } = await db.from("episodes").update({ is_active: form.get("active") !== "true" }).eq("id", Number(form.get("id")));
  done(`/admin/episodes?anime=${Number(form.get("anime_id"))}`, error ? error.message : "Updated");
}

export async function deleteEpisode(form: FormData) {
  const db = await requireAdmin();
  const { error } = await db.from("episodes").delete().eq("id", Number(form.get("id")));
  done(`/admin/episodes?anime=${Number(form.get("anime_id"))}`, error ? error.message : "Deleted");
}

export async function setPersonalVideoMode(form: FormData) {
  const db = await requireAdmin();
  const enabled = form.get("enabled") === "true";
  const { error } = await db.from("site_settings").upsert(
    { key: "personal_video_mode", value: { enabled }, updated_at: new Date().toISOString() },
    { onConflict: "key" },
  );
  done("/admin/episodes", error ? error.message : enabled ? "Personal video sources are public" : "Personal video sources are private");
}

export async function saveGlobalVideoSources(form: FormData) {
  const db = await requireAdmin();
  const slots = Array.from({ length: 5 }, (_, index) => {
    const n = index + 1;
    const label = String(form.get(`source_${n}_label`) ?? `Source ${n}`).trim().slice(0, 60) || `Source ${n}`;
    const url = String(form.get(`source_${n}_url`) ?? "").trim();
    const enabled = form.get(`source_${n}_enabled`) === "on";
    return { id: n, label, url, enabled };
  });
  const invalid = slots.find((slot) => slot.url && !link.safeParse(slot.url.replaceAll("{malId}", "1").replaceAll("{episode}", "1").replaceAll("{type}", "sub").replaceAll("{anilistId}", "1")).success);
  if (invalid) done("/admin/sources", `Source ${invalid.id}: enter a valid HTTPS or HTTP URL`);
  const { error } = await db.from("site_settings").upsert(
    { key: "global_video_sources", value: { slots }, updated_at: new Date().toISOString() },
    { onConflict: "key" },
  );
  done("/admin/sources", error ? error.message : "Five video source slots saved");
}


export async function saveVideoApiProviders(form: FormData) {
  const db = await requireAdmin();
  const providers = Array.from({ length: 5 }, (_, index) => {
    const id = index + 1;
    return {
      id,
      name: String(form.get(`api_${id}_name`) ?? `API Provider ${id}`).trim().slice(0, 60) || `API Provider ${id}`,
      endpoint: String(form.get(`api_${id}_endpoint`) ?? "").trim(),
      videoPath: String(form.get(`api_${id}_video_path`) ?? "").trim().slice(0, 160),
      labelPath: String(form.get(`api_${id}_label_path`) ?? "").trim().slice(0, 160),
      mode: form.get(`api_${id}_mode`) === "file" ? "file" as const : form.get(`api_${id}_mode`) === "anivexa" ? "anivexa" as const : "embed" as const,
      enabled: form.get(`api_${id}_enabled`) === "on",
    };
  });
  const invalid = providers.find((provider) => provider.endpoint && (() => {
    try {
      const sample = provider.endpoint.replaceAll("{anilistId}", "1").replaceAll("{malId}", "1").replaceAll("{episode}", "1").replaceAll("{type}", "sub").replaceAll("{anilistId}", "1");
      return new URL(sample).protocol !== "https:";
    } catch { return true; }
  })());
  if (invalid) done("/admin/api-providers", `API ${invalid.id}: use a valid HTTPS endpoint`);
  const { error } = await db.from("site_settings").upsert(
    { key: "video_api_providers", value: { providers }, updated_at: new Date().toISOString() },
    { onConflict: "key" },
  );
  done("/admin/api-providers", error ? error.message : "API providers saved");
}


const blakiteSourceSchema = z.object({
  episode_id: z.coerce.number().int().positive(),
  anime_id: z.coerce.number().int().positive(),
  content_id: z.string().trim().min(1).max(80),
  season_number: z.coerce.number().int().min(1).max(100),
  episode_number: z.coerce.number().int().positive(),
  embed_url: optionalLink,
  stream_url: optionalLink,
  download_url: optionalLink,
}).refine((v) => Boolean(v.embed_url || v.stream_url), { message: "Add an Embed or Stream URL" });

export async function saveBlakiteSource(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const parsed = blakiteSourceSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) done(`/admin/blakite?anime=${animeId}`, "Enter Content ID and at least one valid Embed or Stream URL");
  const v = parsed.data;
  const row = {
    episode_id: v.episode_id,
    label: "Blakite",
    content_id: v.content_id,
    season_number: v.season_number,
    episode_number: v.episode_number,
    embed_url: v.embed_url,
    stream_url: v.stream_url,
    download_url: v.download_url,
    video_url: v.embed_url || v.stream_url!,
    sort_order: 0,
    is_active: true,
  };
  const existing = await db.from("episode_video_sources").select("id").eq("episode_id", v.episode_id).eq("label", "Blakite").maybeSingle();
  const result = existing.data?.id
    ? await db.from("episode_video_sources").update(row).eq("id", existing.data.id)
    : await db.from("episode_video_sources").insert(row);
  done(`/admin/blakite?anime=${animeId}`, result.error ? result.error.message : "Blakite episode links saved");
}

export async function deleteBlakiteSource(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const episodeId = Number(form.get("episode_id"));
  const { error } = await db.from("episode_video_sources").delete().eq("episode_id", episodeId).eq("label", "Blakite");
  done(`/admin/blakite?anime=${animeId}`, error ? error.message : "Blakite links removed");
}


const bulkBlakiteLineSchema = z.object({
  episode_number: z.coerce.number().int().positive(),
  season_number: z.coerce.number().int().min(1).max(100),
  provider_episode_number: z.coerce.number().int().positive(),
  embed_url: optionalLink,
  stream_url: optionalLink,
  download_url: optionalLink,
}).refine((v) => Boolean(v.embed_url || v.stream_url), { message: "Add an Embed or Stream URL" });

export async function bulkSaveBlakiteSources(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const pasted = String(form.get("lines") ?? "").trim();
  const fallbackContentId = String(form.get("content_id") ?? "").trim();
  const path = `/admin/blakite?anime=${animeId}`;
  if (!Number.isInteger(animeId) || animeId < 1 || !pasted) done(path, "Select a title and paste the Blakite URLs");

  type LinkSet = { contentId: string; season: number; providerEpisode: number; embed: string | null; stream: string | null; download: string | null };
  const grouped = new Map<string, LinkSet>();
  const rawLines = pasted.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const isRawUrlList = rawLines.every((line) => /^https?:\/\//i.test(line));

  if (isRawUrlList) {
    for (const raw of rawLines) {
      let url: URL;
      try { url = new URL(raw); } catch { done(path, "One of the pasted lines is not a valid URL"); }
      if (url.hostname !== "blakiteapi.xyz" && !url.hostname.endsWith(".blakiteapi.xyz")) {
        done(path, "Only Blakite URLs are accepted in the paste box");
      }
      const match = url.pathname.match(/^\/(embed|stream|download)\/([^/]+)\/(\d+)-(\d+)\/?$/i);
      if (!match) done(path, `Could not read this URL: ${raw}`);
      const [, kind, contentId, seasonText, episodeText] = match;
      const season = Number(seasonText);
      const providerEpisode = Number(episodeText);
      const key = `${contentId}:${season}:${providerEpisode}`;
      const item = grouped.get(key) ?? { contentId, season, providerEpisode, embed: null, stream: null, download: null };
      const field = kind.toLowerCase() as "embed" | "stream" | "download";
      item[field] = url.toString();
      grouped.set(key, item);
    }
  } else {
    for (const [index, line] of rawLines.entries()) {
      const parts = line.split("|").map((part) => part.trim());
      let episode: string | undefined;
      let season = "1";
      let providerEpisode: string | undefined;
      let embed = "";
      let stream = "";
      let download = "";
      if (parts.length === 4) {
        [episode, embed, stream, download] = parts;
        providerEpisode = episode;
      } else if (parts.length >= 6) {
        [episode, season, providerEpisode, embed, stream, download] = parts;
      } else {
        done(path, `Line ${index + 1}: paste raw Blakite URLs (one per line), or use the old pipe-separated format`);
      }
      const parsed = bulkBlakiteLineSchema.safeParse({
        episode_number: episode,
        season_number: season,
        provider_episode_number: providerEpisode || episode,
        embed_url: embed || "",
        stream_url: stream || "",
        download_url: download || "",
      });
      if (!parsed.success) done(path, `Bulk format error on line ${index + 1}`);
      const contentId = fallbackContentId;
      if (!contentId) done(path, "Enter the Blakite Content ID for pipe-separated lines");
      const v = parsed.data;
      const key = `${contentId}:${v.season_number}:${v.provider_episode_number}`;
      grouped.set(key, { contentId, season: v.season_number, providerEpisode: v.provider_episode_number, embed: v.embed_url, stream: v.stream_url, download: v.download_url });
    }
  }

  const items = [...grouped.values()];
  if (!items.length) done(path, "No episode URLs found");
  const contentIds = [...new Set(items.map((item) => item.contentId))];
  if (contentIds.length !== 1) done(path, "Paste URLs for one Blakite content ID at a time");
  let { data: episodes, error: episodeError } = await db.from("episodes").select("id,number").eq("anime_id", animeId);
  if (episodeError) done(path, episodeError.message);
  const episodeMap = new Map((episodes ?? []).map((episode) => [Number(episode.number), episode.id]));
  const missingItems = items.filter((item) => !episodeMap.has(item.providerEpisode));
  if (missingItems.length) {
    const newEpisodes = missingItems.map((item) => ({
      anime_id: animeId,
      number: item.providerEpisode,
      title: `Season ${item.season} Episode ${item.providerEpisode}`,
      video_url: item.embed || item.stream!,
      is_active: true,
    }));
    const created = await db.from("episodes").upsert(newEpisodes, { onConflict: "anime_id,number" });
    if (created.error) done(path, `Could not create missing episodes: ${created.error.message}`);
    const refreshed = await db.from("episodes").select("id,number").eq("anime_id", animeId);
    if (refreshed.error) done(path, refreshed.error.message);
    episodes = refreshed.data;
    episodeMap.clear();
    for (const episode of episodes ?? []) episodeMap.set(Number(episode.number), episode.id);
  }

  for (const item of items) {
    const episodeId = episodeMap.get(item.providerEpisode);
    if (!episodeId) done(path, `Could not prepare episode ${item.providerEpisode}`);
    const row = {
      episode_id: episodeId,
      label: "Blakite",
      content_id: item.contentId,
      season_number: item.season,
      episode_number: item.providerEpisode,
      embed_url: item.embed,
      stream_url: item.stream,
      download_url: item.download,
      video_url: item.embed || item.stream!,
      sort_order: 0,
      is_active: true,
    };
    const existing = await db.from("episode_video_sources").select("id").eq("episode_id", episodeId).eq("label", "Blakite").maybeSingle();
    const result = existing.data?.id
      ? await db.from("episode_video_sources").update(row).eq("id", existing.data.id)
      : await db.from("episode_video_sources").insert(row);
    if (result.error) done(path, result.error.message);
  }
  done(path, `${items.length} episode link sets saved from ${rawLines.length} pasted URLs`);
}

export async function setBlakiteFanDub(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const enabled = form.get("fan_dub") === "true";
  const { error } = await db.from("anime").update({ fan_dub: enabled }).eq("id", animeId);
  done(`/admin/blakite?anime=${animeId}`, error ? error.message : enabled ? "Fan Dub enabled for this title" : "Fan Dub disabled for this title");
}


export async function addBlakiteFromSingleUrl(form: FormData) {
  const db = await requireAdmin();
  const animeId = Number(form.get("anime_id"));
  const episodeId = Number(form.get("episode_id"));
  const sourceUrl = String(form.get("source_url") ?? "").trim();
  const path = `/admin/blakite?anime=${animeId}`;
  if (!Number.isInteger(animeId) || animeId < 1 || !Number.isInteger(episodeId) || episodeId < 1) {
    done(path, "Select a title and an episode first");
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    done(path, "Paste one valid Blakite episode URL");
  }
  if (parsedUrl.hostname !== "blakiteapi.xyz" && !parsedUrl.hostname.endsWith(".blakiteapi.xyz")) {
    done(path, "Use a Blakite Embed, Stream or Download URL");
  }
  const match = parsedUrl.pathname.match(/^\/(embed|stream|download)\/([^/]+)\/(\d+)-(\d+)\/?$/i);
  if (!match) done(path, "URL format not recognized. Example: https://blakiteapi.xyz/embed/0223564/2-1");
  const [, , contentId, seasonText, providerEpisodeText] = match;
  const seasonNumber = Number(seasonText);
  const providerEpisodeNumber = Number(providerEpisodeText);
  const { data: episode } = await db.from("episodes").select("id").eq("id", episodeId).eq("anime_id", animeId).maybeSingle();
  if (!episode) done(path, "Selected episode does not belong to this title");
  const base = `https://blakiteapi.xyz`;
  const suffix = `/${contentId}/${seasonNumber}-${providerEpisodeNumber}`;
  const row = {
    episode_id: episodeId,
    label: "Blakite",
    content_id: contentId,
    season_number: seasonNumber,
    episode_number: providerEpisodeNumber,
    embed_url: `${base}/embed${suffix}`,
    stream_url: `${base}/stream${suffix}`,
    download_url: `${base}/download${suffix}`,
    video_url: `${base}/embed${suffix}`,
    sort_order: 0,
    is_active: true,
  };
  const existing = await db.from("episode_video_sources").select("id").eq("episode_id", episodeId).eq("label", "Blakite").maybeSingle();
  const result = existing.data?.id
    ? await db.from("episode_video_sources").update(row).eq("id", existing.data.id)
    : await db.from("episode_video_sources").insert(row);
  done(path, result.error ? result.error.message : "Episode saved. Embed, Stream and Download links were generated automatically.");
}

const bulkAnimeIds = (form: FormData) => [...new Set(form.getAll("ids").map((v) => Number(v)).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 500);

export async function bulkAnimeAction(form: FormData) {
  const db = await requireAdmin();
  const ids = bulkAnimeIds(form);
  const action = String(form.get("bulk_action") ?? "");
  if (!ids.length) done("/admin/anime", "Select at least one series");
  if (action === "delete") {
    const { error } = await db.from("anime").delete().in("id", ids);
    done("/admin/anime", error ? error.message : `${ids.length} series deleted`);
  }
  if (action === "fan_dub_on" || action === "fan_dub_off") {
    const { error } = await db.from("anime").update({ fan_dub: action === "fan_dub_on" }).in("id", ids);
    done("/admin/anime", error ? error.message : `Fan Dub updated for ${ids.length} series`);
  }
  done("/admin/anime", "Unsupported bulk action");
}

function parseCsvRows(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"' && quoted && source[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
      row = []; cell = "";
    } else cell += ch;
  }
  row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

export async function importAnimeFile(form: FormData) {
  const db = await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size < 1 || file.size > 2 * 1024 * 1024) done("/admin/anime", "Choose a file smaller than 2 MB");
  const text = await file.text();
  const allowedAnime = (row: Record<string, unknown>) => ({
    title: String(row.title ?? "").trim(),
    media_type: ["anime", "movie", "series"].includes(String(row.media_type)) ? String(row.media_type) : "anime",
    fan_dub: row.fan_dub === true || row.fan_dub === "true",
    description: row.description ? String(row.description) : null,
    cover_url: row.cover_url ? String(row.cover_url) : null,
    banner_url: row.banner_url ? String(row.banner_url) : null,
    trailer_url: row.trailer_url ? String(row.trailer_url) : null,
    genres: Array.isArray(row.genres) ? row.genres : String(row.genres ?? "").split(",").map((g) => g.trim()).filter(Boolean),
    year: row.year ? Number(row.year) : null,
    total_episodes: row.total_episodes ? Number(row.total_episodes) : null,
    tmdb_id: row.tmdb_id ? Number(row.tmdb_id) : null,
    season_number: row.season_number ? Number(row.season_number) : 1,
  });
  let animeRows: Record<string, unknown>[] = [];
  let episodeRows: Record<string, unknown>[] = [];
  if (file.name.toLowerCase().endsWith(".csv")) {
    const rows = parseCsvRows(text);
    const headers = (rows.shift() ?? []).map((h) => h.trim());
    const records = rows.map((values) => Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""])));
    if (headers.includes("anime_id")) episodeRows = records;
    else animeRows = records;
  } else {
    try {
      const parsed = JSON.parse(text);
      animeRows = Array.isArray(parsed) ? parsed : parsed.anime;
      episodeRows = Array.isArray(parsed?.episodes) ? parsed.episodes : [];
    } catch { done("/admin/anime", "Invalid JSON file"); }
  }
  if (!Array.isArray(animeRows) || animeRows.length < 1 || animeRows.length > 500) done("/admin/anime", "File must contain 1–500 anime records");
  const idMap = new Map<number, number>();
  let imported = 0;
  for (const raw of animeRows) {
    const row = allowedAnime(raw);
    if (!row.title || row.title.length > 300 || (row.cover_url && !link.safeParse(row.cover_url).success) || (row.banner_url && !link.safeParse(row.banner_url).success) || (row.trailer_url && !link.safeParse(row.trailer_url).success)) {
      done("/admin/anime", "Import stopped: check anime title and image/video URLs");
    }
    const { data, error } = await db.from("anime").insert(row).select("id").single();
    if (error || !data) done("/admin/anime", error?.message ?? "Could not import anime");
    const oldId = Number(raw.id);
    if (oldId > 0) idMap.set(oldId, Number(data.id));
    imported++;
  }
  let episodesImported = 0;
  if (episodeRows.length) {
    if (episodeRows.length > 2000) done("/admin/anime", "JSON file may contain at most 2,000 episodes");
    const rows = episodeRows.map((raw) => ({
      anime_id: idMap.get(Number(raw.anime_id)) ?? Number(raw.anime_id),
      number: Number(raw.number),
      title: raw.title ? String(raw.title) : null,
      video_url: String(raw.video_url ?? ""),
      thumbnail_url: raw.thumbnail_url ? String(raw.thumbnail_url) : null,
      duration: raw.duration ? Number(raw.duration) : null,
      subtitles: Array.isArray(raw.subtitles) ? raw.subtitles : typeof raw.subtitles === "string" ? (() => { try { const value = JSON.parse(raw.subtitles as string); return Array.isArray(value) ? value : []; } catch { return []; } })() : [],
      is_active: raw.is_active !== false,
    }));
    if (rows.some((r) => !r.anime_id || !Number.isInteger(r.number) || r.number < 1 || !link.safeParse(r.video_url).success || (r.thumbnail_url && !link.safeParse(r.thumbnail_url).success))) {
      done("/admin/anime", "Episode import needs matching exported anime IDs and valid video URLs");
    }
    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await db.from("episodes").insert(rows.slice(i, i + 100));
      if (error) done("/admin/anime", error.message);
      episodesImported += Math.min(100, rows.length - i);
    }
  }
  done("/admin/anime", `Imported ${imported} anime and ${episodesImported} episodes`);
}



export async function saveSeoRobotsSettings(form: FormData) {
  const db = await requireAdmin();
  const allowIndexing = form.get("allow_indexing") === "true";
  const customRules = String(form.get("custom_rules") ?? "").slice(0, 2000);
  const { error } = await db.from("site_settings").upsert(
    { key: "seo_robots_control", value: { allow_indexing: allowIndexing, custom_rules: customRules }, updated_at: new Date().toISOString() },
    { onConflict: "key" },
  );
  done("/admin/seo", error ? error.message : "Robots settings saved");
}


export async function saveMediaCdnSettings(form: FormData) {
  const db = await requireAdmin();
  const raw = String(form.get("cdn_base_url") ?? "").trim().replace(/\/$/, "");
  let cdnBaseUrl = "";
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") done("/admin/media", "CDN URL must use HTTPS");
      cdnBaseUrl = parsed.origin;
    } catch { done("/admin/media", "Enter a valid CDN domain URL"); }
  }
  const { error } = await db.from("site_settings").upsert(
    { key: "media_cdn_base_url", value: { url: cdnBaseUrl }, updated_at: new Date().toISOString() },
    { onConflict: "key" },
  );
  done("/admin/media", error ? error.message : "CDN domain saved");
}
