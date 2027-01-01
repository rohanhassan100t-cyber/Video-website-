import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const raw = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${raw.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const db = await requireAdmin();
  const format = request.nextUrl.searchParams.get("format") === "csv" ? "csv" : "json";
  const table = request.nextUrl.searchParams.get("table") === "episodes" ? "episodes" : "anime";
  if (format === "csv") {
    const { data, error } = await db.from(table).select("*").order("id", { ascending: true }).limit(10000);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const rows = data ?? [];
    const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    const body = [headers.map(csvCell).join(","), ...rows.map((row) => headers.map((key) => csvCell(row[key])).join(","))].join("\r\n");
    return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${table}-export.csv"`, "Cache-Control": "no-store" } });
  }
  const [{ data: anime, error: animeError }, { data: episodes, error: episodeError }] = await Promise.all([
    db.from("anime").select("*").order("id", { ascending: true }).limit(10000),
    db.from("episodes").select("*").order("id", { ascending: true }).limit(20000),
  ]);
  if (animeError || episodeError) return NextResponse.json({ error: animeError?.message ?? episodeError?.message }, { status: 500 });
  return new NextResponse(JSON.stringify({ exported_at: new Date().toISOString(), anime: anime ?? [], episodes: episodes ?? [] }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="anime-library-export.json"', "Cache-Control": "no-store" },
  });
}
