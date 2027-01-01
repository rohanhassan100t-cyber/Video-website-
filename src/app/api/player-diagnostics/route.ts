import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const allowedEvents = new Set(["source_failed", "source_fallback", "all_sources_failed", "hls_fatal", "video_error", "embed_slow"]);

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 2048) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const event = typeof body.event === "string" ? body.event : "";
  if (!allowedEvents.has(event)) return NextResponse.json({ error: "Unsupported event" }, { status: 400 });
  const episodeId = Number(body.episodeId);
  if (!Number.isInteger(episodeId) || episodeId < 1) return NextResponse.json({ error: "Invalid episode" }, { status: 400 });
  const sourceLabel = typeof body.sourceLabel === "string" ? body.sourceLabel.slice(0, 80) : "Unknown source";
  const sourceHost = typeof body.sourceHost === "string" ? body.sourceHost.slice(0, 120) : "unknown";
  const detail = typeof body.detail === "string" ? body.detail.replace(/[\r\n\t]/g, " ").slice(0, 180) : "";
  console.warn("[PLAYER_DIAGNOSTIC]", JSON.stringify({
    event,
    episodeId,
    sourceLabel,
    sourceHost,
    detail,
    timestamp: new Date().toISOString(),
  }));
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
