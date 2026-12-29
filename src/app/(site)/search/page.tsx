"use client";

import { useEffect, useState } from "react";
import Card from "@/components/anime/Card";
import type { Media } from "@/lib/anilist/types";

const KEY = "vidbinge:recent";

export default function SearchPage() {
  const [term, setTerm] = useState("");
  const [items, setItems] = useState<Media[]>([]);
  const [status, setStatus] = useState("");
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    } catch {}
  }, []);

  useEffect(() => {
    const q = term.trim();
    setItems([]);
    if (q.length < 2) {
      setStatus("");
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("Searching...");
      try {
        const res = await fetch(`/api/anilist/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const json = await res.json();
        if (!res.ok) return setStatus(json.error);
        setItems(json.media);
        setStatus(json.media.length ? "" : "No results found.");
        if (json.media.length) {
          setRecent((old) => {
            const next = [q, ...old.filter((r) => r !== q)].slice(0, 6);
            try {
              localStorage.setItem(KEY, JSON.stringify(next));
            } catch {}
            return next;
          });
        }
      } catch {
        if (!controller.signal.aborted) setStatus("Search failed. Try again.");
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  return (
    <main className="px-4 pt-20 md:px-10">
      <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search anime..." aria-label="Search anime" autoFocus className="w-full rounded bg-card px-4 py-3 outline-none focus:ring-2 focus:ring-brand" />
      {!term && recent.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {recent.map((r) => <button key={r} onClick={() => setTerm(r)} className="rounded-full bg-card px-3 py-1 text-sm">{r}</button>)}
        </div>
      )}
      <p role="status" className="my-4 text-neutral-400">{status}</p>
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
        {items.map((m) => <Card key={m.id} media={m} />)}
      </div>
    </main>
  );
}
