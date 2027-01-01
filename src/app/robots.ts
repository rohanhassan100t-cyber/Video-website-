import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 3600;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://video-website-nu.vercel.app").replace(/\/$/, "");
  const { data } = await createPublicClient().from("site_settings").select("value").eq("key", "seo_robots_control").maybeSingle();
  const allow = data?.value?.allow_indexing !== false;
  return {
    rules: [
      { userAgent: "*", allow: allow ? "/" : undefined, disallow: allow ? ["/admin/", "/api/"] : "/" },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
