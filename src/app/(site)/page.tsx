import Hero from "@/components/home/Hero";
import Row from "@/components/home/Row";
import Library from "@/components/library/Library";
import Shelf from "@/components/library/Shelf";
import { getHomeData } from "@/lib/anilist/client";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 300;

const defaults = {
  heroEnabled: true, libraryEnabled: true,
  enabled: ["available", "trending", "season", "top", "action", "romance", "fantasy"],
  order: ["available", "trending", "season", "top", "action", "romance", "fantasy"],
  titles: {},
};

export default async function HomePage() {
  const data = await getHomeData().catch((error) => {
    console.error("AniList home data failed:", error);
    return null;
  });

  let available: { href: string; title: string; cover: string }[] = [];
  let layout: any = defaults;
  try {
    const client = createPublicClient();
    const [{ data: titles, error }, { data: setting }] = await Promise.all([
      client.from("anime").select("id,title,cover_url,episodes(number)").order("created_at", { ascending: false }).limit(20),
      client.from("site_settings").select("value").eq("key", "homepage_builder_v1").maybeSingle(),
    ]);
    if (error) console.error("Supabase anime shelf failed:", error);
    available = (titles ?? []).filter((t) => Array.isArray(t.episodes) && t.episodes.length > 0).map((t) => ({
      href: `/watch/${t.id}/${Math.min(...t.episodes.map((e) => e.number))}`, title: t.title, cover: t.cover_url,
    }));
    if (setting?.value && typeof setting.value === "object") layout = { ...defaults, ...setting.value };
  } catch (error) {
    console.error("Homepage settings unavailable:", error);
  }

  const sectionMap: Record<string, React.ReactNode> = {
    available: available.length ? <Shelf title={layout.titles?.available || "Available to Watch"} items={available} /> : null,
    trending: data ? <Row title={layout.titles?.trending || "Trending Now"} items={data.trending.media} /> : null,
    season: data ? <Row title={layout.titles?.season || "Popular This Season"} items={data.season.media} /> : null,
    top: data ? <Row title={layout.titles?.top || "Top Rated"} items={data.top.media} /> : null,
    action: data ? <Row title={layout.titles?.action || "Action"} items={data.action.media} /> : null,
    romance: data ? <Row title={layout.titles?.romance || "Romance"} items={data.romance.media} /> : null,
    fantasy: data ? <Row title={layout.titles?.fantasy || "Fantasy"} items={data.fantasy.media} /> : null,
  };
  const sections = Array.isArray(layout.order) ? layout.order : defaults.order;
  const enabled = Array.isArray(layout.enabled) ? layout.enabled : defaults.enabled;

  return <main className="space-y-4">
    {data && layout.heroEnabled !== false && <Hero items={data.trending.media.filter((m) => m.bannerImage).slice(0, 5)} />}
    {layout.libraryEnabled !== false && <Library />}
    {data ? sections.filter((key: string) => enabled.includes(key)).map((key: string) => <div key={key}>{sectionMap[key] ?? null}</div>) : <section className="px-4 py-10 text-center text-neutral-400"><p className="font-semibold text-white">Anime catalogue is temporarily unavailable.</p><p className="mt-2 text-sm">Please refresh in a moment. The live catalogue could not be reached.</p></section>}
  </main>;
}
