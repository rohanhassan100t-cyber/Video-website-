"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Info, Play } from "lucide-react";
import type { Media } from "@/lib/anilist/types";

export default function Hero({ items }: { items: Media[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % items.length), 7000);
    return () => clearTimeout(timer);
  }, [index, items.length]);

  const item = items[index];
  if (!item) return null;
  const title = item.title.english ?? item.title.romaji;
  const text = item.description?.replace(/<[^>]*>/g, "");

  return (
    <section className="relative h-[70dvh] min-h-[420px] overflow-hidden">
      <AnimatePresence>
        <motion.div key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="absolute inset-0">
          <Image src={item.bannerImage ?? item.coverImage.extraLarge} alt={title} fill unoptimized priority className="object-cover" />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 max-w-2xl space-y-3 p-4 md:p-10">
        <h1 className="line-clamp-2 text-3xl font-black md:text-5xl">{title}</h1>
        <p className="line-clamp-3 text-sm text-neutral-300 md:text-base">{text}</p>
        <div className="flex gap-3">
          <Link href={`/anime/${item.id}`} className="flex items-center gap-2 rounded bg-brand px-5 py-2.5 font-semibold">
            <Play size={18} fill="currentColor" /> Play
          </Link>
          <Link href={`/anime/${item.id}`} className="flex items-center gap-2 rounded bg-white/20 px-5 py-2.5 font-semibold">
            <Info size={18} /> More Info
          </Link>
        </div>
        <div className="flex gap-1">
          {items.map((m, i) => (
            <button key={m.id} onClick={() => setIndex(i)} aria-label={`Show slide ${i + 1}`} className="py-2">
              <span className={`block h-1 w-6 rounded ${i === index ? "bg-brand" : "bg-white/30"}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
