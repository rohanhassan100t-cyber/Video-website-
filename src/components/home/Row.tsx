import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import type { Media } from "@/lib/anilist/types";

export default function Row({ title, items }: { title: string; items: Media[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="px-4 text-lg font-bold md:px-10 md:text-xl">{title}</h2>
      <ul className="flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-4 md:scroll-px-10 md:px-10">
        {items.map((m) => {
          const name = m.title.english ?? m.title.romaji;
          const score = m.averageScore ? (m.averageScore / 10).toFixed(1) : "N/A";
          return (
            <li key={m.id} className="w-32 shrink-0 snap-start md:w-48">
              <Link href={`/anime/${m.id}`} className="group block transition duration-300 hover:z-10 hover:scale-110 focus-visible:scale-110">
                <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-card">
                  <Image src={m.coverImage.large} alt={name} fill unoptimized className="object-cover" />
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/90 to-transparent p-2 text-xs opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                    <p>{[m.format, m.seasonYear].filter(Boolean).join(" • ")}</p>
                    <p className="text-neutral-400">{m.genres.slice(0, 3).join(", ")}</p>
                  </div>
                </div>
                <p className="mt-2 truncate text-sm font-medium">{name}</p>
                <p className="flex items-center gap-1 text-xs text-neutral-400">
                  <Star size={12} className="text-yellow-400" fill="currentColor" /> {score}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
