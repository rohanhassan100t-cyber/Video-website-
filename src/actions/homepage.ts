"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

const sectionKeys = ["available", "trending", "season", "top", "action", "romance", "fantasy"] as const;
type SectionKey = typeof sectionKeys[number];

export async function saveHomepageLayout(form: FormData) {
  const db = await requireAdmin();
  const enabled = sectionKeys.filter((key) => form.get("enabled_" + key) === "on");
  const requestedOrder = String(form.get("section_order") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value): value is SectionKey => sectionKeys.includes(value as SectionKey));
  const order = [...new Set([...requestedOrder, ...sectionKeys])];
  const titles: Record<SectionKey, string> = {
    available: String(form.get("title_available") ?? "Available to Watch").trim().slice(0, 60) || "Available to Watch",
    trending: String(form.get("title_trending") ?? "Trending Now").trim().slice(0, 60) || "Trending Now",
    season: String(form.get("title_season") ?? "Popular This Season").trim().slice(0, 60) || "Popular This Season",
    top: String(form.get("title_top") ?? "Top Rated").trim().slice(0, 60) || "Top Rated",
    action: String(form.get("title_action") ?? "Action").trim().slice(0, 60) || "Action",
    romance: String(form.get("title_romance") ?? "Romance").trim().slice(0, 60) || "Romance",
    fantasy: String(form.get("title_fantasy") ?? "Fantasy").trim().slice(0, 60) || "Fantasy",
  };
  const layout = {
    version: 1,
    heroEnabled: form.get("hero_enabled") === "on",
    libraryEnabled: form.get("library_enabled") === "on",
    enabled,
    order,
    titles,
    updatedAt: new Date().toISOString(),
  };
  const { error } = await db.from("site_settings").upsert(
    { key: "homepage_builder_v1", value: layout, updated_at: new Date().toISOString() },
    { onConflict: "key" },
  );
  revalidatePath("/");
  revalidatePath("/admin/homepage");
  redirect("/admin/homepage?msg=" + encodeURIComponent(error ? error.message : "Homepage layout saved"));
}
