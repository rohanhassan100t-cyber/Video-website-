"use client";
export default function BulkBar({count,onClear}:{count:number;onClear:()=>void}) {
 if(!count)return null;
 return <div role="status" className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-xl border border-cyan-300/20 bg-[#10243a]/95 px-4 py-3 shadow-2xl shadow-black/30 backdrop-blur"><span className="text-xs font-semibold text-cyan-100">{count} selected</span><button type="button" onClick={onClear} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10">Clear selection</button></div>;
}