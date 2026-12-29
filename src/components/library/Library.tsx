"use client";

import { useEffect, useState } from "react";
import Shelf from "./Shelf";
import { LIST_KEY, PROGRESS_KEY, read, type Progress, type Saved } from "@/lib/library";

export default function Library({ full = false }: { full?: boolean }) {
  const [data, setData] = useState<{ list: Saved[]; progress: Progress[] } | null>(null);

  useEffect(() => {
    setData({ list: read<Saved>(LIST_KEY), progress: read<Progress>(PROGRESS_KEY) });
  }, []);

  if (!data) return null;
  const watching = data.progress.filter((p) => !p.completed);

  return (
    <>
      <Shelf title="Continue Watching" items={watching} />
      {full && <Shelf title="My List" items={data.list} />}
      {full && <Shelf title="Completed" items={data.progress.filter((p) => p.completed)} />}
      {full && !data.list.length && !data.progress.length && <p className="px-4 text-neutral-400 md:px-10">Your list is empty.</p>}
    </>
  );
}
