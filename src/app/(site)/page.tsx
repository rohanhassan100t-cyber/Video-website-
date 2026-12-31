import Hero from "@/components/home/Hero";
import Row from "@/components/home/Row";
import Library from "@/components/library/Library";
import Shelf from "@/components/library/Shelf";
import { getHomeData } from "@/lib/anilist/client";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 300;

export default async function HomePage() {
  const data = await getHomeData().catch((error) => {
    console.error("AniList home data failed:", error);
    return null;
  });

  // The public anime library is optional. A Supabase configuration or
  // connection problem must never prevent AniList's live catalogue loading.
  let available: { href: string; title: string; cover: string }[] = [];
  try {
    const { data: titles, error } = await createPublicClient()
      .from("anime")
      .select("id,title,cover_url,episodes(number)")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) console.error("Supabase anime shelf failed:", error);
    available = (titles ?? [])
      .filter((t) => Array.isArray(t.episodes) && t.episodes.length > 0)
      .map((t) => ({
        href: `/watch/${t.id}/${Math.min(...t.episodes.map((e) => e.number))}`,
        title: t.title,
        cover: t.cover_url,
      }));
  } catch (error) {
    console.error("Supabase anime shelf unavailable:", error);
  }

  if (!data) {
    return (
      <main className="space-y-4 pt-20 text-neutral-400">
        <Library />
        <Shelf title="Available to Watch" items={available} />
        <section className="px-4 py-10 text-center">
          <p className="font-semibold text-white">Anime catalogue is temporarily unavailable.</p>
          <p className="mt-2 text-sm">Please refresh in a moment. The live catalogue could not be reached.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="space-y-4">
      <Hero items={data.trending.media.filter((m) => m.bannerImage).slice(0, 5)} />
      <Library />
      <Shelf title="Available to Watch" items={available} />
      <Row title="Trending Now" items={data.trending.media} />
      <Row title="Popular This Season" items={data.season.media} />
      <Row title="Top Rated" items={data.top.media} />
      <Row title="Action" items={data.action.media} />
      <Row title="Romance" items={data.romance.media} />
      <Row title="Fantasy" items={data.fantasy.media} />
    </main>
  );
}
