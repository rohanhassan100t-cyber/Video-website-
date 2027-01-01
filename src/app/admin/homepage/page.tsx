import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { saveHomepageLayout } from "@/actions/homepage";

export const metadata: Metadata = { title: "Homepage Builder | Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const sections = [
  ["available", "Available to Watch", "Your playable library"],
  ["trending", "Trending Now", "Trending anime from AniList"],
  ["season", "Popular This Season", "Current season picks"],
  ["top", "Top Rated", "Highest-rated titles"],
  ["action", "Action", "Action genre"],
  ["romance", "Romance", "Romance genre"],
  ["fantasy", "Fantasy", "Fantasy genre"],
] as const;

export default async function HomepageBuilderPage({ searchParams }: { searchParams: Promise<{msg?: string}> }) {
  const db = await requireAdmin();
  const [{ data }, params] = await Promise.all([
    db.from("site_settings").select("value").eq("key", "homepage_builder_v1").maybeSingle(),
    searchParams,
  ]);
  const config = data?.value ?? {};
  const enabled = Array.isArray(config.enabled) ? config.enabled : sections.map(([key]) => key);
  const titles = config.titles ?? {};
  const order = Array.isArray(config.order) ? config.order.join(",") : sections.map(([key]) => key).join(",");
  return <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
    <header><p className="text-xs font-bold uppercase tracking-[.18em] text-cyan-300">Site appearance</p><h1 className="mt-2 text-3xl font-bold text-white">Homepage Builder</h1><p className="mt-2 text-sm text-slate-400">Choose which content blocks appear on your public homepage and customize their headings.</p></header>
    {params.msg && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{params.msg}</p>}
    <form action={saveHomepageLayout} className="space-y-5">
      <section className="rounded-2xl border border-white/[.07] bg-[#14233a] p-5">
        <h2 className="font-semibold text-white">Homepage elements</h2>
        <p className="mt-1 text-xs text-slate-400">Keep the hero and library visible or hide them.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-4 text-sm text-slate-200"><input type="checkbox" name="hero_enabled" defaultChecked={config.heroEnabled !== false} className="size-4 accent-cyan-400"/> Featured hero banner</label>
          <label className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-4 text-sm text-slate-200"><input type="checkbox" name="library_enabled" defaultChecked={config.libraryEnabled !== false} className="size-4 accent-cyan-400"/> Browse library section</label>
        </div>
      </section>
      <section className="rounded-2xl border border-white/[.07] bg-[#14233a] p-5">
        <h2 className="font-semibold text-white">Content sections</h2>
        <p className="mt-1 text-xs text-slate-400">Enable sections and edit the titles displayed on the website.</p>
        <div className="mt-4 space-y-3">
          {sections.map(([key, label, description]) => <div key={key} className="grid gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-4 sm:grid-cols-[1fr_1.4fr] sm:items-center">
            <label className="flex items-start gap-3"><input type="checkbox" name={"enabled_"+key} defaultChecked={enabled.includes(key)} className="mt-1 size-4 accent-cyan-400"/><span><span className="block text-sm font-semibold text-slate-200">{label}</span><span className="mt-1 block text-xs text-slate-500">{description}</span></span></label>
            <input aria-label={label+" section title"} name={"title_"+key} defaultValue={titles[key] ?? label} maxLength={60} className="w-full rounded-lg border border-white/10 bg-[#0b1729] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300/50"/>
          </div>)}
        </div>
        <label className="mt-4 block text-xs font-semibold text-slate-400">Section order (comma-separated keys)</label>
        <input name="section_order" defaultValue={order} className="mt-2 w-full rounded-lg border border-white/10 bg-[#0b1729] px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-cyan-300/50"/>
        <p className="mt-2 text-xs text-slate-500">Keys: available, trending, season, top, action, romance, fantasy. Move a key earlier to show that section first.</p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3"><a href="/" target="_blank" rel="noreferrer" className="text-sm font-semibold text-cyan-300 hover:text-cyan-200">Open live homepage</a><button type="submit" className="rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-[#071322] transition hover:bg-cyan-300">Save homepage layout</button></div>
    </form>
  </main>;
}
