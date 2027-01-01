"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Result = { id:number; name:string; status:"online"|"error"|"disabled"; http_status:number|null; latency_ms:number|null; checked_at:string; detail:string };

export default function ApiProviderStatus() {
  const [results,setResults]=useState<Result[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const inFlight=useRef(false);
  const check=useCallback(async()=>{
    if(inFlight.current)return;
    inFlight.current=true;setBusy(true);setError("");
    try{
      const response=await fetch("/api/admin/api-status",{method:"POST",cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"API test failed");
      setResults(data.results||[]);
    }catch(e){setError(e instanceof Error?e.message:"API test failed");}
    finally{inFlight.current=false;setBusy(false);}
  },[]);
  useEffect(()=>{void check();},[check]);
  const online=results.filter(x=>x.status==="online").length;
  const enabled=results.filter(x=>x.status!=="disabled").length;
  return <section className="space-y-4 rounded-2xl border border-white/10 bg-[#101624] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-bold text-white">API connection status</h2><p className="mt-1 text-xs text-slate-500">Tests each enabled provider's configured HTTPS base URL. A response does not confirm that episode or playback routes work.</p></div>
      <button type="button" onClick={()=>void check()} disabled={busy} className="rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-50">{busy?"Testing...":"Test APIs"}</button>
    </div>
    {results.length>0&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-3"><div className="rounded-xl border border-white/[.06] bg-black/20 p-3"><p className="text-xs text-slate-500">Responding</p><p className="mt-1 text-2xl font-bold text-emerald-300">{online}<span className="text-sm text-slate-500"> / {enabled}</span></p></div><div className="rounded-xl border border-white/[.06] bg-black/20 p-3"><p className="text-xs text-slate-500">Failed</p><p className="mt-1 text-2xl font-bold text-red-300">{results.filter(x=>x.status==="error").length}</p></div><div className="rounded-xl border border-white/[.06] bg-black/20 p-3"><p className="text-xs text-slate-500">Disabled</p><p className="mt-1 text-2xl font-bold text-slate-300">{results.filter(x=>x.status==="disabled").length}</p></div></div>}
    {error&&<p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
    {results.length>0&&<div className="grid gap-2 sm:grid-cols-2">{results.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-black/20 px-3 py-3"><div className="min-w-0"><p className="text-sm font-semibold text-white">{item.name}</p><p className="mt-1 text-xs text-slate-500">{item.detail}{item.http_status!==null?" · HTTP "+item.http_status:""}{item.latency_ms!==null?" · "+item.latency_ms+" ms":""}</p><p className="mt-1 text-[10px] text-slate-600">{new Date(item.checked_at).toLocaleString()}</p></div><span className={"rounded-full px-3 py-1 text-xs font-bold "+(item.status==="online"?"bg-emerald-500/10 text-emerald-300":item.status==="disabled"?"bg-slate-500/10 text-slate-400":"bg-red-500/10 text-red-300")}>{item.status}</span></div>)}</div>}
    {results.length===0&&!error&&<p className="rounded-xl border border-white/[.06] bg-black/20 p-4 text-xs text-slate-500">Testing configured APIs…</p>}
  </section>;
}
