"use client";
import { useCallback, useEffect, useRef, useState } from "react";
type Result = { slot_id:number; label:string; status:"online"|"error"|"disabled"; http_status:number|null; latency_ms:number|null; checked_at:string; detail:string };
export default function ServerHealthCheck() {
 const [results,setResults]=useState<Result[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const inFlight=useRef(false);
 const check=useCallback(async(automatic=false)=>{
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);if(!automatic)setError("");
  try{
   const response=await fetch("/api/admin/server-health",{method:"POST",cache:"no-store"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Health check failed");
   setResults(data.results||[]);setError("");
  }catch(e){setError(e instanceof Error?e.message:"Health check failed");}
  finally{inFlight.current=false;setBusy(false);}
 },[]);
 useEffect(()=>{void check(true);const timer=window.setInterval(()=>void check(true),60_000);return()=>window.clearInterval(timer);},[check]);
 return <section className="space-y-4 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-white">Server health</h2><p className="mt-1 text-xs text-slate-500">Automatic checks every 60 seconds while this admin page is open. A responding endpoint does not guarantee video playback.</p></div><button type="button" onClick={()=>void check(false)} disabled={busy} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50">{busy?"Testing...":"Re-check all servers"}</button></div>
  {error&&<p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
  {results.length>0&&<div className="grid gap-2 sm:grid-cols-2">{results.map(item=><div key={item.slot_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-black/20 px-3 py-3"><div><p className="text-sm font-semibold text-white">{item.label}</p><p className="mt-1 text-xs text-slate-500">{item.detail}{item.http_status?" · HTTP "+item.http_status:""}{item.latency_ms!==null?" · "+item.latency_ms+" ms":""}</p><p className="mt-1 text-[10px] text-slate-600">{new Date(item.checked_at).toLocaleString()}</p></div><span className={"rounded-full px-3 py-1 text-xs font-bold "+(item.status==="online"?"bg-emerald-500/10 text-emerald-300":item.status==="disabled"?"bg-slate-500/10 text-slate-400":"bg-red-500/10 text-red-300")}>{item.status}</span></div>)}</div>}
  {results.length===0&&!error&&<p className="rounded-xl border border-white/[.06] bg-black/20 p-4 text-xs text-slate-500">Checking configured servers…</p>}
 </section>;
}
