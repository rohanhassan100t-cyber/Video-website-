"use client";
import { useMemo,useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import BulkBar from "@/components/admin/BulkBar";
import { bulkAnimeAction } from "@/actions/admin";
import EmptyState from "@/components/admin/EmptyState";
export type DataColumn={key:string;label:string;className?:string};
export type DataAction={label:string;hrefPrefix:string;hrefSuffix?:string};
export default function DataTable({rows,columns,emptyTitle="No records found",emptyDescription,actions=[],rowActions,selectable=true}:{rows:Record<string,any>[];columns:DataColumn[];emptyTitle?:string;emptyDescription?:string;actions?:DataAction[];rowActions?:ReactNode[];selectable?:boolean}) {
 const [selected,setSelected]=useState<(string|number)[]>([]);
 const ids=useMemo(()=>rows.map(r=>r.id as string|number),[rows]);
 const all=ids.length>0&&ids.every(id=>selected.includes(id));
 const toggle=(id:string|number)=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const toggleAll=()=>setSelected(old=>all?old.filter(id=>!ids.includes(id)):[...new Set([...old,...ids])]);
 return <><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead className="sticky top-0 z-10 bg-[#151515] text-[10px] font-semibold uppercase tracking-[.14em] text-neutral-500"><tr>{selectable&&<th className="w-10 px-4 py-3"><input type="checkbox" checked={all} onChange={toggleAll} aria-label="Select all rows" className="size-3.5 accent-cyan-400"/></th>}{columns.map(c=><th key={c.key} className={`px-3 py-3 ${c.className??""}`}>{c.label}</th>)}{(actions.length>0||rowActions)&&<th className="px-4 py-3 text-right">Actions</th>}</tr></thead><tbody className="divide-y divide-white/[.08]">{rows.map(row=><tr key={String(row.id)} className={`transition hover:bg-white/[.035] ${selected.includes(row.id)?"bg-cyan-400/[.045]":""}`}>{selectable&&<td className="px-4 py-3"><input type="checkbox" checked={selected.includes(row.id)} onChange={()=>toggle(row.id)} aria-label={`Select row ${row.id}`} className="size-3.5 accent-cyan-400"/></td>}{columns.map(c=><td key={c.key} className={`px-3 py-3 text-xs text-slate-300 ${c.className??""}`}>{String(row[c.key]??"—")}</td>)}{(actions.length>0||rowActions)&&<td className="px-4 py-3"><div className="flex items-center justify-end gap-2">{rowActions?.[rows.indexOf(row)]}{actions.map(a=><Link key={a.label} href={`${a.hrefPrefix}${row.id}${a.hrefSuffix??""}`} className="rounded-full border border-white/10 px-3 py-2 text-[10px] font-semibold text-neutral-300 hover:bg-white/10">{a.label}</Link>)}</div></td>}</tr>)}</tbody></table>{rows.length===0&&<EmptyState title={emptyTitle} description={emptyDescription}/>}</div>{selectable && <form action={bulkAnimeAction} onSubmit={(event)=>{const submitter=(event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;if(submitter?.value==="delete" && !window.confirm(`Delete ${selected.length} selected series? This cannot be undone.`)) event.preventDefault();}} className="mt-2">
  {selected.map((id)=><input key={id} type="hidden" name="ids" value={id}/>)}
  <BulkBar count={selected.length} onClear={()=>setSelected([])}/>
  {selected.length>0 && <div className="sticky bottom-20 z-20 mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#101827]/95 p-3 shadow-xl backdrop-blur">
    <button type="submit" name="bulk_action" value="fan_dub_on" className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300">Enable Fan Dub</button>
    <button type="submit" name="bulk_action" value="fan_dub_off" className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10">Disable Fan Dub</button>
    <button type="submit" name="bulk_action" value="delete" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/20">Delete selected</button>
  </div>}
 </form>}</>;
}