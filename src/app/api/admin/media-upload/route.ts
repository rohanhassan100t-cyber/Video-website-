import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data: isAdmin } = await db.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image" }, { status: 400 });
  if (file.size < 1 || file.size > 20 * 1024 * 1024) return NextResponse.json({ error: "Image must be under 20 MB" }, { status: 413 });
  if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
    return NextResponse.json({ error: "Only JPG, PNG, WebP and AVIF images are supported" }, { status: 415 });
  }

  try {
    const original = Buffer.from(await file.arrayBuffer());
    const pipeline = sharp(original, { limitInputPixels: 40000000 }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
    const format = form.get("format") === "avif" ? "avif" : "webp";
    const optimized = format === "avif" ? await pipeline.avif({ quality: 55, effort: 4 }).toBuffer() : await pipeline.webp({ quality: 82, effort: 5 }).toBuffer();
    const safeName = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "media";
    const path = `${Date.now()}-${safeName}.${format}`;
    const { error } = await db.storage.from("media").upload(path, optimized, {
      contentType: format === "avif" ? "image/avif" : "image/webp", cacheControl: "31536000", upsert: false,
    });
    if (error) return NextResponse.json({ error: "Storage upload failed" }, { status: 500 });
    const { data } = db.storage.from("media").getPublicUrl(path);
    const { data: cdnRow } = await db.from("site_settings").select("value").eq("key", "media_cdn_base_url").maybeSingle();
    const cdnBase = typeof cdnRow?.value?.url === "string" ? cdnRow.value.url.replace(/\/$/, "") : "";
    return NextResponse.json({ ok: true, path, url: cdnBase ? `${cdnBase}/${path}` : data.publicUrl, size: optimized.byteLength, format });
  } catch {
    return NextResponse.json({ error: "Could not process this image" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data: isAdmin } = await db.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const path = typeof body.path === "string" ? body.path : "";
  if (!path || path.includes("..") || path.startsWith("/") || path.length > 240) return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  const { error } = await db.storage.from("media").remove([path]);
  if (error) return NextResponse.json({ error: "Could not delete file" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
