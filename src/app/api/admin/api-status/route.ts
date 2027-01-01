import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Provider = { id: number; name?: string; endpoint?: string; mode?: string; enabled?: boolean };

function safeHttpsEndpoint(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("HTTPS URL required");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host === "0.0.0.0" || host === "127.0.0.1" || host === "::1" ||
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)) {
    throw new Error("Private or local hosts are not allowed");
  }
  return url;
}

export async function POST() {
  const db = await requireAdmin();
  const { data, error } = await db.from("site_settings").select("value").eq("key", "video_api_providers").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load API provider settings" }, { status: 500 });
  const providers = (data?.value?.providers ?? []) as Provider[];
  const results = await Promise.all(providers.map(async (provider) => {
    const name = provider.name?.trim() || `API Provider ${provider.id}`;
    if (!provider.enabled) return { id: provider.id, name, status: "disabled", http_status: null, latency_ms: null, checked_at: new Date().toISOString(), detail: "Provider is disabled" };
    if (!provider.endpoint?.trim()) return { id: provider.id, name, status: "error", http_status: null, latency_ms: null, checked_at: new Date().toISOString(), detail: "No API base URL configured" };
    let endpoint: URL;
    try { endpoint = safeHttpsEndpoint(provider.endpoint.trim()); }
    catch (e) { return { id: provider.id, name, status: "error", http_status: null, latency_ms: null, checked_at: new Date().toISOString(), detail: e instanceof Error ? e.message : "Invalid URL" }; }
    const started = Date.now();
    try {
      const response = await fetch(endpoint, { method: "GET", headers: { Accept: "application/json,text/plain,*/*" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
      const latency = Date.now() - started;
      await response.body?.cancel().catch(() => {});
      const ok = response.status >= 200 && response.status < 400;
      return { id: provider.id, name, status: ok ? "online" : "error", http_status: response.status, latency_ms: latency, checked_at: new Date().toISOString(), detail: ok ? "Base URL responded; API routes not yet verified" : "Base URL returned an HTTP error" };
    } catch (e) {
      return { id: provider.id, name, status: "error", http_status: null, latency_ms: Date.now() - started, checked_at: new Date().toISOString(), detail: e instanceof Error ? e.name : "Request failed" };
    }
  }));
  return NextResponse.json({ results });
}
