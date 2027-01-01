import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const episodeId = Number(body.episodeId);
  const animeId = Number(body.animeId);
  if (!Number.isInteger(episodeId) || episodeId < 1 || !Number.isInteger(animeId) || animeId < 1) {
    return NextResponse.json({ error: "Invalid episode" }, { status: 400 });
  }
  const sourceLabel = typeof body.sourceLabel === "string" ? body.sourceLabel.slice(0, 80) : "Unknown";
  let sourceHost = "unknown";
  try { sourceHost = new URL(String(body.sourceUrl || "")).hostname.slice(0, 120); } catch {}
  const message = typeof body.message === "string" ? body.message.replace(/[\r\n\t]/g, " ").slice(0, 500) : "User reported a playback problem";
  const errorCode = typeof body.errorCode === "string" ? body.errorCode.slice(0, 60) : "user_report";
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  const { error } = await db.from("player_errors").insert({
    user_id: auth.user?.id ?? null, episode_id: episodeId, anime_id: animeId,
    source_label: sourceLabel, source_host: sourceHost, error_code: errorCode, message,
  });
  if (error) return NextResponse.json({ error: "Could not submit report" }, { status: 500 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
