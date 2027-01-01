"use client";

import { useState } from "react";

type Result = { slot_id: number; label: string; status: "online" | "error" | "disabled"; http_status: number | null; latency_ms: number | null; checked_at: string; detail: string };

export default function ServerHealthCheck() {
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function check() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/server-health", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Health check failed");
      setResults(data.results || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Health check failed");
    } finally { setBusy(false); }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold text-white">Server health</h2><p className="mt-1 text-xs text-slate-500">Checks whether each configured player endpoint responds. This does not guarantee that a video will play.</p></div>
        <button type="button" onClick={check} disabled={busy} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50">{busy ? "Testing..." : "Test all servers"}</button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
      {results.length > 0 && <div className="space-y-2">{results.map((item) => <div key={item.slot_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-black/20 px-3 py-3"><div><p className="text-sm font-semibold text-white">{item.label}</p><p className="mt-1 text-xs text-slate-500">{item.detail}{item.http_status ? ` · HTTP ${item.http_status}` : ""}{item.latency_ms !== null ? ` · ${item.latency_ms} ms` : ""}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${item.status === "online" ? "bg-emerald-500/10 text-emerald-300" : item.status === "disabled" ? "bg-slate-500/10 text-slate-400" : "bg-red-500/10 text-red-300"}`}>{item.status}</span></div>)}</div>}
    </section>
  );
}
