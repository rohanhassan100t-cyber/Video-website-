import { saveMediaCdnSettings } from "@/actions/admin";
import MediaManager from "@/components/admin/MediaManager";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MediaManagerPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const db = await requireAdmin();
  const [{ data: objects, error }, { data: cdnRow }] = await Promise.all([
    db.storage.from("media").list("", { limit: 1000, sortBy: { column: "created_at", order: "desc" } }),
    db.from("site_settings").select("value").eq("key", "media_cdn_base_url").maybeSingle(),
  ]);
  const cdnBase = typeof cdnRow?.value?.url === "string" ? cdnRow.value.url : "";
  const files = (objects ?? []).filter((item) => item.name && item.id).map((item) => {
    const { data } = db.storage.from("media").getPublicUrl(item.name);
    return { name: item.name, created_at: item.created_at, metadata: item.metadata as { size?: number; mimetype?: string } | null, url: cdnBase ? `${cdnBase.replace(/\\/$/, "")}/${item.name}` : data.publicUrl };
  });
  const totalBytes = files.reduce((sum, file) => sum + (Number(file.metadata?.size) || 0), 0);
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-7 sm:py-9">
    <header><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Asset pipeline</p><h1 className="mt-2 text-2xl font-black text-white">Media & Storage Manager</h1><p className="mt-2 text-sm text-slate-400">Upload images, automatically optimize them to WebP, inspect storage usage and manage the media CDN hostname.</p></header>
    {msg && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">{msg}</p>}
    {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">Storage listing failed. Run the media storage migration and confirm admin storage policies.</p>}
    <MediaManager files={files} totalBytes={totalBytes}/>
    <section className="rounded-2xl border border-white/10 bg-[#101624] p-5 sm:p-6">
      <h2 className="font-bold text-white">Cloudflare / Bunny CDN</h2>
      <p className="mt-2 text-sm leading-6 text-slate-400">Create a pull zone or CDN distribution with the Supabase public media bucket URL as its origin, then enter the HTTPS CDN hostname below. The CDN hostname will be used for newly uploaded media and the Media Manager preview. Existing database image URLs are not rewritten automatically.</p>
      <form action={saveMediaCdnSettings} className="mt-4 flex flex-col gap-3 sm:flex-row"><input name="cdn_base_url" type="url" placeholder="https://cdn.example.com" defaultValue={cdnBase} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-white"/><button className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-[#071323]">Save CDN domain</button></form>
    </section>
    <section className="rounded-2xl border border-white/10 bg-[#101624] p-5"><h2 className="font-bold text-white">Video thumbnail generator</h2><p className="mt-2 text-sm leading-6 text-slate-400">Frame extraction from remote video URLs is not enabled yet because many video hosts block browser/server frame access. For reliable thumbnails, upload a permitted frame image here; it will be optimized automatically.</p></section>
  </main>;
}
