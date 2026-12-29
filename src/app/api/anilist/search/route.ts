import { NextResponse, type NextRequest } from "next/server";
import { browse } from "@/lib/anilist/browse";
import { createAdminClient } from "@/lib/supabase/admin";

async function allowed(ip: string) {
  try {
    const { data } = await createAdminClient().rpc("check_rate_limit", { p_key: `search:${ip}`, p_limit: 20, p_window_seconds: 60 });
    return data !== false;
  } catch {
    return true;
  }
}

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (search.length < 2) return NextResponse.json({ media: [] });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (!(await allowed(ip))) return NextResponse.json({ error: "Too many searches. Wait a minute." }, { status: 429 });
  try {
    const { media } = await browse({ search, sort: "SEARCH_MATCH" });
    return NextResponse.json({ media });
  } catch {
    return NextResponse.json({ error: "Search failed. Try again." }, { status: 502 });
  }
}
