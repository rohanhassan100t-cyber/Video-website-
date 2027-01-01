import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Row from "@/components/home/Row";
import ListButton from "@/components/library/ListButton";
import { getDetail, NotFoundError } from "@/lib/anilist/browse";
import { createPublicClient } from "@/lib/supabase/public";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  if (!/^[a-z0-9-]{1,160}$/i.test(id)) notFound();
  try {
    let anilistId = Number(id);
    if (!Number.isInteger(anilistId) || anilistId < 1) {
      const { data } = await createPublicClient().from("anime").select("anilist_id").eq("seo_slug", id).maybeSingle();
      if (!data?.anilist_id) notFound();
      anilistId = data.anilist_id;
    }
    return await getDetail(anilistId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await load((await params).id);
  const { data: local } = await createPublicClient().from("anime").select("seo_slug,meta_title,meta_description,og_image_url,canonical_url").eq("anilist_id", m.id).maybeSingle();
  const title = local?.meta_title || m.title.english || m.title.romaji;
  const description = local?.meta_description || m.description?.replace(/<[^>]*>/g, "").slice(0, 160) || "";
  const image = local?.og_image_url || m.bannerImage || m.coverImage.extraLarge;
  return { title, description, alternates: { canonical: local?.canonical_url || `https://video-website-nu.vercel.app/anime/${local?.seo_slug || m.id}` },
    openGraph: { title, description, images: image ? [image] : [] },
    twitter: { card: "summary_large_image", title, description, images: image ? [image] : [] } };
}

export default async function AnimePage({ params }: Props) {
  const m = await load((await params).id);
  const title = m.title.english ?? m.title.romaji;
  const facts = [m.averageScore && `★ ${(m.averageScore / 10).toFixed(1)}`, m.format, m.seasonYear, m.episodes && `${m.episodes} episodes`, m.status?.replaceAll("_", " "), m.studios.nodes[0]?.name];
  const related = m.relations.nodes.filter((r) => r.type === "ANIME" && !r.isAdult);
  const similar = m.recommendations.nodes.flatMap((n) => (n.mediaRecommendation && !n.mediaRecommendation.isAdult ? [n.mediaRecommendation] : []));

  const { data: local } = await createPublicClient().from("anime").select("id,seo_slug,cover_alt,meta_description,og_image_url,canonical_url,episodes(id,number,title,thumbnail_url,thumbnail_alt,seo_slug,is_active)").eq("anilist_id", m.id).maybeSingle();
  const savedEpisodes = (local?.episodes ?? []).filter((e) => e.is_active).sort((a, b) => a.number - b.number);
  const totalEpisodes = Math.min(Math.max(Number(m.episodes) || 0, ...savedEpisodes.map((e) => e.number), 1), 500);
  const episodeList = savedEpisodes.length
    ? savedEpisodes
    : Array.from({ length: totalEpisodes }, (_, i) => ({ id: -(i + 1), number: i + 1, title: null as string | null, thumbnail_url: null as string | null, seo_slug: null as string | null, thumbnail_alt: null as string | null }));
  const watchId = local?.seo_slug || local?.id || m.id;
  const playHref = totalEpisodes > 0 ? `/anime/${watchId}/episode-1` : null;

  const jsonLd = { "@context": "https://schema.org", "@type": "TVSeries", name: title,
    description: local?.meta_description || m.description?.replace(/<[^>]*>/g, "").slice(0, 500),
    image: local?.og_image_url || m.bannerImage || m.coverImage.extraLarge, genre: m.genres,
    numberOfEpisodes: totalEpisodes, url: local?.canonical_url || `https://video-website-nu.vercel.app/anime/${local?.seo_slug || m.id}` };

  return (
    <main className="space-y-6">\n      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\\\u003c") }} />
      <div className="relative h-56 md:h-96">
        <Image src={m.bannerImage ?? m.coverImage.extraLarge} alt={local?.cover_alt || `${title} banner`} fill unoptimized priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg to-transparent" />
      </div>
      <div className="relative -mt-24 flex flex-col gap-4 px-4 md:flex-row md:px-10">
        <Image src={m.coverImage.extraLarge} alt={local?.cover_alt || `${title} poster`} width={200} height={300} unoptimized className="w-32 self-start rounded-md md:w-48" />
        <div className="space-y-3 md:pt-24">
          <h1 className="text-3xl font-black">{title}</h1>
          <p className="text-sm text-neutral-400">{facts.filter(Boolean).join(" • ")}</p>
          <p className="text-sm">{m.genres.join(", ")}</p>
          <div className="flex flex-wrap gap-2">
            {playHref && <Link href={playHref} className="rounded bg-brand px-5 py-2 font-semibold">Play Episode 1</Link>}
            <ListButton item={{ href: `/anime/${local?.seo_slug || m.id}`, title, cover: m.coverImage.large }} />
          </div>
          <p className="max-w-3xl text-sm text-neutral-300">{m.description?.replace(/<[^>]*>/g, "")}</p>
        </div>
      </div>
      {episodeList.length > 0 && (
        <section className="px-4 md:px-10">
          <h2 className="mb-3 text-lg font-bold">Episodes ({episodeList.length})</h2>
          <ul className="grid gap-2 md:grid-cols-3">
            {episodeList.map((e) => (
              <li key={e.number}>
                <Link href={`/anime/${watchId}/${e.seo_slug || `episode-${e.number}`}`} className="flex items-center gap-3 rounded bg-card p-2 text-sm">
                  {e.thumbnail_url && <img src={e.thumbnail_url} alt={e.thumbnail_alt || `${title} episode ${e.number} thumbnail`} loading="lazy" className="aspect-video w-24 rounded object-cover" />}
                  {e.number}. {e.title ?? "Episode"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {m.trailer?.site === "youtube" && (
        <section className="px-4 md:px-10">
          <h2 className="mb-3 text-lg font-bold">Trailer</h2>
          <iframe src={`https://www.youtube-nocookie.com/embed/${m.trailer.id}`} title={`${title} trailer`} allowFullScreen loading="lazy" className="aspect-video w-full max-w-3xl rounded-md" />
        </section>
      )}
      <section className="px-4 md:px-10">
        <h2 className="mb-3 text-lg font-bold">Characters</h2>
        <ul className="grid grid-cols-4 gap-3 md:grid-cols-12">
          {m.characters.nodes.map((c) => (
            <li key={c.id} className="text-center text-xs">
              <Image src={c.image.medium} alt={c.name.full} width={80} height={80} unoptimized className="mx-auto size-16 rounded-full object-cover" />
              <p className="mt-1">{c.name.full}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="px-4 md:px-10">
        <h2 className="mb-3 text-lg font-bold">Staff</h2>
        <ul className="grid gap-1 text-sm md:grid-cols-2">
          {m.staff.edges.map((s, i) => <li key={i}>{s.node.name.full} <span className="text-neutral-400">({s.role})</span></li>)}
        </ul>
      </section>
      <Row title="Related" items={related} />
      <Row title="You May Also Like" items={similar} />
    </main>
  );
}
