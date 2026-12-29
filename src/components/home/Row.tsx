import Card from "@/components/anime/Card";
import type { Media } from "@/lib/anilist/types";

export default function Row({ title, items }: { title: string; items: Media[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="px-4 text-lg font-bold md:px-10 md:text-xl">{title}</h2>
      <ul className="flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-4 md:scroll-px-10 md:px-10">
        {items.map((m) => (
          <li key={m.id} className="w-32 shrink-0 snap-start md:w-48">
            <Card media={m} />
          </li>
        ))}
      </ul>
    </section>
  );
}
