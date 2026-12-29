import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/anime/Card";
import { browse, FORMATS, GENRES, SORTS, STATUSES } from "@/lib/anilist/browse";

export const metadata: Metadata = { title: "Browse" };

export default async function BrowsePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const pick = (value: string | undefined, list: string[]) => (value && list.includes(value) ? value : undefined);
  const page = Math.min(Math.max(Math.trunc(Number(q.page)) || 1, 1), 200);
  const year = Number(q.year);
  const filters = {
    genre: pick(q.genre, GENRES),
    format: pick(q.format, FORMATS),
    status: pick(q.status, STATUSES),
    sort: pick(q.sort, Object.keys(SORTS)) ?? "POPULARITY_DESC",
    year: Number.isInteger(year) && year >= 1960 && year <= 2030 ? year : undefined,
  };
  const { media, pageInfo } = await browse({ ...filters, page });
  const years = Array.from({ length: 40 }, (_, i) => String(new Date().getFullYear() + 1 - i));
  const select = (name: string, label: string, options: [string, string][], value?: string | number) => (
    <select name={name} aria-label={label} defaultValue={value ?? ""} className="rounded bg-card px-3 py-2 text-sm">
      {name !== "sort" && <option value="">{label}</option>}
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
  const same = (list: string[]): [string, string][] => list.map((v) => [v, v.replaceAll("_", " ")]);
  const href = (p: number) => {
    const params = new URLSearchParams({ page: String(p) });
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, String(v)));
    return `/browse?${params}`;
  };

  return (
    <main className="px-4 pt-20 md:px-10">
      <h1 className="text-2xl font-bold">Browse</h1>
      <form action="/browse" className="my-4 flex flex-wrap gap-2">
        {select("genre", "Genre", same(GENRES), filters.genre)}
        {select("year", "Year", same(years), filters.year)}
        {select("format", "Format", same(FORMATS), filters.format)}
        {select("status", "Status", same(STATUSES), filters.status)}
        {select("sort", "Sort", Object.entries(SORTS), filters.sort)}
        <button className="rounded bg-brand px-5 py-2 text-sm font-semibold">Apply</button>
      </form>
      {media.length === 0 && <p className="text-neutral-400">No results found.</p>}
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
        {media.map((m) => <Card key={m.id} media={m} />)}
      </div>
      <nav aria-label="Pages" className="my-6 flex justify-center gap-4">
        {page > 1 && <Link href={href(page - 1)} className="rounded bg-card px-4 py-2">Previous</Link>}
        {pageInfo.hasNextPage && <Link href={href(page + 1)} className="rounded bg-card px-4 py-2">Next</Link>}
      </nav>
    </main>
  );
}
