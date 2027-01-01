import { notFound, redirect } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";

type Props = { params: Promise<{ id: string; episode: string }> };

export default async function AnimeEpisodeSlugPage({ params }: Props) {
  const { id, episode } = await params;
  if (!/^[a-z0-9-]{1,160}$/i.test(id) || !/^[a-z0-9-]{1,160}$/i.test(episode)) notFound();
  const db = createPublicClient();
  const numericId = Number(id);
  const [byLocalId, byAniListId, bySlug] = await Promise.all([
    Number.isInteger(numericId) && numericId > 0 ? db.from("anime").select("id,anilist_id,seo_slug").eq("id", numericId).maybeSingle() : Promise.resolve({ data: null }),
    Number.isInteger(numericId) && numericId > 0 ? db.from("anime").select("id,anilist_id,seo_slug").eq("anilist_id", numericId).maybeSingle() : Promise.resolve({ data: null }),
    db.from("anime").select("id,anilist_id,seo_slug").eq("seo_slug", id).maybeSingle(),
  ]);
  const anime = byLocalId.data ?? byAniListId.data ?? bySlug.data;
  if (!anime) notFound();
  const { data: savedEpisode } = await db.from("episodes").select("number").eq("anime_id", anime.id).eq("seo_slug", episode).maybeSingle();
  const match = episode.match(/^episode-(\d+)$/i);
  const number = savedEpisode?.number ?? (match ? Number(match[1]) : null);
  if (!number || !Number.isInteger(number) || number < 1) notFound();
  redirect(`/watch/${anime.seo_slug || anime.id}/${number}`);
}
