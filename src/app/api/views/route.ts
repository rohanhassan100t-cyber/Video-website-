import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const id = Number(body?.episodeId);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ ok: false }, { status: 400 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const db = createAdminClient();
  const { data } = await db.rpc("check_rate_limit", { p_key: `view:${ip}:${id}`, p_limit: 1, p_window_seconds: 3600 });
  if (data === true) await db.rpc("record_view", { p_episode_id: id });
  return NextResponse.json({ ok: true });
}
