import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import Row from "@/components/home/Row";
import { getDetail, NotFoundError } from "@/lib/anilist/browse";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  if (!/^\d{1,9}$/.test(id)) notFound();
  try {
    return await getDetail(Number(id));
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await load((await params).id);
  return { title: m.title.english ?? m.title.romaji, description: m.description?.replace(/<[^>]*>/g, "").slice(0, 160) };
}

export default async function AnimePage({ params }: Props) {
  const m = await load((await params).id);
  const title = m.title.english ?? m.title.romaji;
  const facts = [m.averageScore && `★ ${(m.averageScore / 10).toFixed(1)}`, m.format, m.seasonYear, m.episodes && `${m.episodes} episodes`, m.status?.replaceAll("_", " "), m.studios.nodes[0]?.name];
  const related = m.relations.nodes.filter((r) => r.type === "ANIME" && !r.isAdult);
  const similar = m.recommendations.nodes.flatMap((n) => (n.mediaRecommendation && !n.mediaRecommendation.isAdult ? [n.mediaRecommendation] : []));

  return (
    <main className="space-y-6">
      <div className="relative h-56 md:h-96">
        <Image src={m.bannerImage ?? m.coverImage.extraLarge} alt="" fill unoptimized priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg to-transparent" />
      </div>
      <div className="relative -mt-24 flex flex-col gap-4 px-4 md:flex-row md:px-10">
        <Image src={m.coverImage.extraLarge} alt={title} width={200} height={300} unoptimized className="w-32 self-start rounded-md md:w-48" />
        <div className="space-y-3 md:pt-24">
          <h1 className="text-3xl font-black">{title}</h1>
          <p className="text-sm text-neutral-400">{facts.filter(Boolean).join(" • ")}</p>
          <p className="text-sm">{m.genres.join(", ")}</p>
          <p className="max-w-3xl text-sm text-neutral-300">{m.description?.replace(/<[^>]*>/g, "")}</p>
        </div>
      </div>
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
