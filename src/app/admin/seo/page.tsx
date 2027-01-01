import Link from "next/link";
import { saveSeoRobotsSettings } from "@/actions/admin";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SeoManagerPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const db = await requireAdmin();
  const [{ data: settings }, { count: animeCount }, { count: episodeCount }] = await Promise.all([
    db.from("site_settings").select("value").eq("key", "seo_robots_control").maybeSingle(),
    db.from("anime").select("id", { count: "exact", head: true }),
    db.from("episodes").select("id", { count: "exact", head: true }),
  ]);
  const allow = settings?.value?.allow_indexing !== false;
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
    <header><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Search visibility</p><h1 className="mt-2 text-2xl font-black text-white">SEO Manager</h1><p className="mt-2 text-sm text-slate-400">Manage search metadata from the Anime and Episodes editors. Public pages output Open Graph, canonical metadata and structured data.</p></header>
    {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">{msg}</p>}
    <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-white/10 bg-[#101624] p-5"><p className="text-xs text-slate-400">Anime metadata</p><p className="mt-2 text-2xl font-black text-white">{animeCount ?? 0}</p><Link href="/admin/anime" className="mt-3 inline-block text-sm font-semibold text-cyan-300">Manage anime SEO</Link></div><div className="rounded-2xl border border-white/10 bg-[#101624] p-5"><p className="text-xs text-slate-400">Episode metadata</p><p className="mt-2 text-2xl font-black text-white">{episodeCount ?? 0}</p><Link href="/admin/episodes" className="mt-3 inline-block text-sm font-semibold text-cyan-300">Manage episode SEO</Link></div></div>
    <section className="rounded-2xl border border-white/10 bg-[#101624] p-5 sm:p-6">
      <h2 className="font-bold text-white">Sitemap & robots.txt control</h2>
      <p className="mt-1 text-sm text-slate-400">Sitemap is generated automatically from your active catalogue. Robots settings control whether crawlers may index the site.</p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm"><a className="rounded-lg border border-white/10 px-3 py-2 text-cyan-300" href="/sitemap.xml" target="_blank" rel="noreferrer">Open sitemap.xml</a><a className="rounded-lg border border-white/10 px-3 py-2 text-cyan-300" href="/robots.txt" target="_blank" rel="noreferrer">Open robots.txt</a></div>
      <form action={saveSeoRobotsSettings} className="mt-5 space-y-4">
        <label className="flex items-center gap-3 text-sm text-white"><input type="checkbox" name="allow_indexing" value="true" defaultChecked={allow} className="size-4 accent-cyan-400"/> Allow search engines to index public pages</label>
        <label className="block space-y-2"><span className="text-xs font-semibold text-slate-400">Custom crawler rules (optional)</span><textarea name="custom_rules" rows={4} defaultValue={settings?.value?.custom_rules ?? ""} placeholder="Disallow: /private/" className="w-full rounded-xl border border-white/10 bg-[#0b1120] p-3 text-sm text-white"/></label>
        <button className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-[#071323]">Save robots settings</button>
      </form>
    </section>
    <section className="rounded-2xl border border-white/10 bg-[#101624] p-5"><h2 className="font-bold text-white">Schema.org structured data</h2><p className="mt-2 text-sm leading-6 text-slate-400">Anime pages output TVSeries JSON-LD. Episode watch pages output TVEpisode JSON-LD. Confirm the live pages with Google Rich Results Test after deployment.</p></section>
    <section className="rounded-2xl border border-white/10 bg-[#101624] p-5"><h2 className="font-bold text-white">Media optimization status</h2><p className="mt-2 text-sm leading-6 text-slate-400">Alt text fields are available in the Anime and Episode editors. Automatic WebP/AVIF conversion, video frame extraction and storage/CDN usage reports need a configured image-processing and storage provider before they can safely be enabled.</p></section>
  </main>;
}
