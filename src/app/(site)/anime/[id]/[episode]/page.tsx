import { notFound, redirect } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";

type Props = { params: Promise<{ id: string; episode: string }> };

export default async function AnimeEpisodeSlugPage({ params }: Props) {
  const { id, episode } = await params;
  if (!/^[a-z0-9-]{1,160}$/i.test(id) || !/^[a-z0-9-]{1,160}$/i.test(episode)) notFound();

  const match = episode.match(/^episode-(\d+)$/i);
  const db = createPublicClient();
  const numericId = Number(id);
  const isNumericAniListId = Number.isInteger(numericId) && numericId > 0;

  const [byLocalId, byAniListId, bySlug] = await Promise.all([
    isNumericAniListId ? db.from("anime").select("id,anilist_id,seo_slug").eq("id", numericId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    isNumericAniListId ? db.from("anime").select("id,anilist_id,seo_slug").eq("anilist_id", numericId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    db.from("anime").select("id,anilist_id,seo_slug").eq("seo_slug", id).maybeSingle(),
  ]);

  if (byLocalId.error || byAniListId.error || bySlug.error) {
    throw new Error("Unable to resolve anime episode route");
  }

  const anime = byLocalId.data ?? byAniListId.data ?? bySlug.data;

  // AniList-only catalogue entries do not have a local anime row. Their
  // Episode links still need to reach the watch page using the AniList ID.
  if (!anime) {
    if (isNumericAniListId && match) {
      const number = Number(match[1]);
      if (number >= 1 && number <= 500) redirect(`/watch/${numericId}/${number}`);
    }
    notFound();
  }

  const { data: savedEpisode, error: episodeError } = await db
    .from("episodes")
    .select("number")
    .eq("anime_id", anime.id)
    .eq("seo_slug", episode)
    .maybeSingle();

  if (episodeError) throw new Error("Unable to resolve saved episode");
  const number = savedEpisode?.number ?? (match ? Number(match[1]) : null);
  if (!number || !Number.isInteger(number) || number < 1 || number > 500) notFound();

  redirect(`/watch/${anime.seo_slug || anime.id}/${number}`);
}
