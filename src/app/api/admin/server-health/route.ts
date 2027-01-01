import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Slot = { id: number; label: string; url: string; enabled: boolean };

export async function POST() {
  const db = await requireAdmin();
  const { data, error } = await db.from("site_settings").select("value").eq("key", "global_video_sources").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load server settings" }, { status: 500 });
  const slots = (data?.value?.slots ?? []) as Slot[];
  const results = await Promise.all(slots.map(async (slot) => {
    if (!slot.enabled || !slot.url?.trim()) {
      return { slot_id: slot.id, label: slot.label || `Server ${slot.id}`, status: "disabled", http_status: null, latency_ms: null, checked_at: new Date().toISOString(), detail: "Disabled" };
    }
    let target: URL;
    try {
      const sample = slot.url.replaceAll("{malId}", "1").replaceAll("{anilistId}", "1").replaceAll("{episode}", "1").replaceAll("{type}", "sub");
      target = new URL(sample);
      if (target.protocol !== "https:") throw new Error("HTTPS required");
    } catch {
      return { slot_id: slot.id, label: slot.label || `Server ${slot.id}`, status: "error", http_status: null, latency_ms: null, checked_at: new Date().toISOString(), detail: "Invalid HTTPS URL" };
    }
    const started = Date.now();
    try {
      const response = await fetch(target, { method: "GET", headers: { Range: "bytes=0-0", Accept: "text/html,application/json,*/*" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
      const latency = Date.now() - started;
      const ok = response.status >= 200 && response.status < 400;
      await response.body?.cancel().catch(() => {});
      return { slot_id: slot.id, label: slot.label || `Server ${slot.id}`, status: ok ? "online" : "error", http_status: response.status, latency_ms: latency, checked_at: new Date().toISOString(), detail: ok ? "Endpoint responded" : "Endpoint returned an error" };
    } catch (e) {
      return { slot_id: slot.id, label: slot.label || `Server ${slot.id}`, status: "error", http_status: null, latency_ms: Date.now() - started, checked_at: new Date().toISOString(), detail: e instanceof Error ? e.name : "Request failed" };
    }
  }));
  const { error: saveError } = await db.from("server_health").upsert(results, { onConflict: "slot_id" });
  if (saveError) return NextResponse.json({ error: "Health check ran but results could not be saved" }, { status: 500 });
  return NextResponse.json({ results });
}
