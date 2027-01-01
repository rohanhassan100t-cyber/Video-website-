import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const animeId = Number(request.nextUrl.searchParams.get("animeId"));
  if (!Number.isInteger(animeId) || animeId < 1) return NextResponse.json({ error: "Invalid anime" }, { status: 400 });
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ progress: null }, { headers: { "Cache-Control": "no-store" } });
  const { data, error } = await db.from("playback_progress").select("episode_number,position_seconds,duration_seconds,completed").eq("user_id", auth.user.id).eq("anime_id", animeId).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load progress" }, { status: 500 });
  return NextResponse.json({ progress: data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const animeId = Number(body.animeId), episodeId = Number(body.episodeId), episodeNumber = Number(body.episodeNumber);
  const position = Math.floor(Number(body.positionSeconds)), duration = Math.floor(Number(body.durationSeconds));
  if (![animeId, episodeId, episodeNumber].every(Number.isInteger) || animeId < 1 || episodeId < 1 || episodeNumber < 1 ||
      !Number.isFinite(position) || !Number.isFinite(duration) || position < 0 || duration < 0 || position > 86400 || duration > 86400) {
    return NextResponse.json({ error: "Invalid progress" }, { status: 400 });
  }
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false, reason: "login_required" }, { status: 401 });
  const completed = body.completed === true || (duration > 0 && position / duration >= 0.9);
  const { error } = await db.from("playback_progress").upsert({
    user_id: auth.user.id, anime_id: animeId, episode_id: episodeId, episode_number: episodeNumber,
    position_seconds: position, duration_seconds: duration, completed, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,anime_id" });
  if (error) return NextResponse.json({ error: "Could not save progress" }, { status: 500 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
