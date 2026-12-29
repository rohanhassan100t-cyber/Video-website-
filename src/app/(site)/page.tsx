import Hero from "@/components/home/Hero";
import Row from "@/components/home/Row";
import { getHomeData } from "@/lib/anilist/client";

export const revalidate = 3600;

export default async function HomePage() {
  const data = await getHomeData().catch((error) => {
    console.error(error);
    return null;
  });

  if (!data) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center text-neutral-400">
        Could not load anime right now. Please try again later.
      </main>
    );
  }

  return (
    <main className="space-y-4">
      <Hero items={data.trending.media.filter((m) => m.bannerImage).slice(0, 5)} />
      <Row title="Trending Now" items={data.trending.media} />
      <Row title="Popular This Season" items={data.season.media} />
      <Row title="Top Rated" items={data.top.media} />
      <Row title="Action" items={data.action.media} />
      <Row title="Romance" items={data.romance.media} />
      <Row title="Fantasy" items={data.fantasy.media} />
    </main>
  );
}
