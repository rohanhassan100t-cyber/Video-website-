import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://video-website-nu.vercel.app").replace(/\/$/, "");
  const db = createPublicClient();
  const { data: anime } = await db.from("anime").select("id,anilist_id,created_at,seo_slug,canonical_url,episodes(number,is_active,seo_slug,canonical_url)").limit(50000);
  const rows: MetadataRoute.Sitemap = [{ url: base, changeFrequency: "daily", priority: 1 }];
  for (const item of anime ?? []) {
    const id = item.anilist_id || item.id;
    rows.push({ url: item.canonical_url || `${base}/anime/${id}`, lastModified: item.created_at ? new Date(item.created_at) : undefined, changeFrequency: "weekly", priority: 0.8 });
    for (const episode of (item.episodes ?? []).filter((e: { is_active?: boolean }) => e.is_active !== false)) {
      rows.push({ url: episode.canonical_url || (episode.seo_slug ? `${base}/anime/${item.seo_slug || item.id}/${episode.seo_slug}` : `${base}/watch/${item.seo_slug || item.id}/${episode.number}`), changeFrequency: "monthly", priority: 0.5 });
    }
  }
  return rows;
}
