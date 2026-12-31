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
});

const episodeSchema = z.object({
  anime_id: z.coerce.number().int().positive(),
  number: z.coerce.number().int().positive(),
  title: optionalText,
  video_url: link,
  thumbnail_url: optionalLink,
  duration: optionalInt,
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
  const { error } = id ? await db.from("anime").update(parsed.data).eq("id", id) : await db.from("anime").insert(parsed.data);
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
  const row = { ...parsed.data, subtitles };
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
    rows.map((r) => ({ anime_id: animeId, number: r.data!.number, title: r.data!.title, video_url: r.data!.video_url })),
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
      mode: form.get(`api_${id}_mode`) === "file" ? "file" as const : "embed" as const,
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
  const contentId = String(form.get("content_id") ?? "").trim();
  const lines = String(form.get("lines") ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  const path = `/admin/blakite?anime=${animeId}`;
  if (!Number.isInteger(animeId) || animeId < 1 || !contentId) done(path, "Select a title and enter the Blakite Content ID");
  const parsed = lines.map((line, index) => {
    const parts = line.split("|").map((part) => part.trim());
    let episode_number: string | undefined;
    let season_number = "1";
    let provider_episode_number: string | undefined;
    let embed_url = "";
    let stream_url = "";
    let download_url = "";

    // Short format: episode | embed URL | stream URL | download URL
    if (parts.length === 4) {
      [episode_number, embed_url, stream_url, download_url] = parts;
      provider_episode_number = episode_number;
    // Full format: episode | season | provider episode | embed URL | stream URL | download URL
    } else if (parts.length >= 6) {
      [episode_number, season_number, provider_episode_number, embed_url, stream_url, download_url] = parts;
    } else {
      return bulkBlakiteLineSchema.safeParse({});
    }

    return bulkBlakiteLineSchema.safeParse({
      episode_number,
      season_number,
      provider_episode_number: provider_episode_number || episode_number,
      embed_url: embed_url || "",
      stream_url: stream_url || "",
      download_url: download_url || "",
    });
  });
  const bad = parsed.findIndex((result) => !result.success);
  if (!parsed.length || bad >= 0) done(path, `Bulk format error on line ${bad + 1}. Use either: episode | embed URL | stream URL | download URL, or episode | season | provider episode | embed URL | stream URL | download URL`);
  const { data: episodes, error: episodeError } = await db.from("episodes").select("id,number").eq("anime_id", animeId);
  if (episodeError) done(path, episodeError.message);
  const episodeMap = new Map((episodes ?? []).map((episode) => [Number(episode.number), episode.id]));
  const missing = parsed.findIndex((result) => !episodeMap.has(result.data!.episode_number));
  if (missing >= 0) done(path, `Episode ${parsed[missing].data!.episode_number} is not in Episodes. Add it there first.`);
  const rows = parsed.map((result) => {
    const v = result.data!;
    return { episode_id: episodeMap.get(v.episode_number), label: "Blakite", content_id: contentId, season_number: v.season_number, episode_number: v.provider_episode_number, embed_url: v.embed_url, stream_url: v.stream_url, download_url: v.download_url, video_url: v.embed_url || v.stream_url!, sort_order: 0, is_active: true };
  });
  for (const row of rows) {
    const existing = await db.from("episode_video_sources").select("id").eq("episode_id", row.episode_id).eq("label", "Blakite").maybeSingle();
    const result = existing.data?.id
      ? await db.from("episode_video_sources").update(row).eq("id", existing.data.id)
      : await db.from("episode_video_sources").insert(row);
    if (result.error) done(path, result.error.message);
  }
  done(path, `${rows.length} Blakite episode link sets saved`);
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
