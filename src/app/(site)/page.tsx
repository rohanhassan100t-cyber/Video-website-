import Hero from "@/components/home/Hero";
import Row from "@/components/home/Row";
import Library from "@/components/library/Library";
import Shelf from "@/components/library/Shelf";
import { getHomeData } from "@/lib/anilist/client";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 300;

export default async function HomePage() {
  const data = await getHomeData().catch((error) => {
    console.error(error);
    return null;
  });

  const { data: titles } = await createPublicClient()
    .from("anime")
    .select("id,title,cover_url,episodes!inner(number)")
    .order("created_at", { ascending: false })
    .limit(20);
  const available = (titles ?? []).map((t) => ({ href: `/watch/${t.id}/${Math.min(...t.episodes.map((e) => e.number))}`, title: t.title, cover: t.cover_url }));

  if (!data) {
    return (
      <main className="space-y-4 pt-20 text-neutral-400">
        <Library />
        <Shelf title="Available to Watch" items={available} />
        <p className="px-4">Could not load anime right now. Please try again later.</p>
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
