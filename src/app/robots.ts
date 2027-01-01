import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 3600;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://video-website-nu.vercel.app").replace(/\/$/, "");
  const { data } = await createPublicClient().from("site_settings").select("value").eq("key", "seo_robots_control").maybeSingle();
  const allow = data?.value?.allow_indexing !== false;
  const custom = typeof data?.value?.custom_rules === "string" ? data.value.custom_rules : "";
  const customDisallow = custom.split(/\\r?\\n/).map((line: string) => line.trim()).filter((line: string) => /^disallow:/i.test(line)).map((line: string) => line.replace(/^disallow:\\s*/i, "")).filter((value: string) => value.startsWith("/") && value.length <= 200);
  const customAllow = custom.split(/\\r?\\n/).map((line: string) => line.trim()).filter((line: string) => /^allow:/i.test(line)).map((line: string) => line.replace(/^allow:\\s*/i, "")).filter((value: string) => value.startsWith("/") && value.length <= 200);
  return {
    rules: [
      { userAgent: "*", allow: allow ? ["/", ...customAllow] : undefined, disallow: allow ? ["/admin/", "/api/", ...customDisallow] : "/" },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
