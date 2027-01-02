"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Episode = { id: number; number: number; title: string | null; thumbnail_url?: string | null };
type Props = { episodes: Episode[]; currentNumber: number; hrefBase: string };

export default function EpisodeSelector({ episodes, currentNumber, hrefBase }: Props) {
  const [showAll, setShowAll] = useState(false);
  const visibleEpisodes = useMemo(() => {
    if (showAll) return episodes;
    const first = episodes.slice(0, 4);
    if (currentNumber > 4 && !first.some((episode) => episode.number === currentNumber)) {
      const current = episodes.find((episode) => episode.number === currentNumber);
      if (current) return [...first, current];
    }
    return first;
  }, [episodes, currentNumber, showAll]);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Episodes</h2>
          <p className="mt-1 text-xs text-neutral-400">{episodes.length} episodes</p>
        </div>
        {episodes.length > 4 && (
          <button type="button" onClick={() => setShowAll((value) => !value)} aria-expanded={showAll} className="shrink-0 rounded-md bg-card px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:bg-neutral-800">
            {showAll ? "Show less" : "All Episodes"}
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {visibleEpisodes.map((episode) => (
          <Link
            key={episode.number}
            href={`${hrefBase}/episode-${episode.number}`}
            aria-current={episode.number === currentNumber ? "page" : undefined}
            className={`flex min-h-14 min-w-0 items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${episode.number === currentNumber ? "border-brand bg-brand/10" : "border-white/10 bg-card hover:border-white/30"}`}
          >
            <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-bold ${episode.number === currentNumber ? "bg-brand text-white" : "bg-neutral-800 text-neutral-300"}`}>EP {String(episode.number).padStart(2, "0")}</span>
            <span className="min-w-0 truncate text-xs font-medium text-neutral-300">{episode.title || `Episode ${episode.number}`}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
