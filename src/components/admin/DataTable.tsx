"use client";
import { useMemo,useState } from "react";
import BulkBar from "@/components/admin/BulkBar";
import EmptyState from "@/components/admin/EmptyState";
export type DataColumn<T>={key:keyof T;label:string;className?:string;render?:(row:T)=>React.ReactNode};
export default function DataTable<T extends {id:string|number}>({rows,columns,emptyTitle="No records found",emptyDescription,rowActions,selectable=true}:{rows:T[];columns:DataColumn<T>[];emptyTitle?:string;emptyDescription?:string;rowActions?:(row:T)=>React.ReactNode;selectable?:boolean}) {
 const [selected,setSelected]=useState<(string|number)[]>([]);
 const ids=useMemo(()=>rows.map(r=>r.id),[rows]);
 const all=ids.length>0&&ids.every(id=>selected.includes(id));
 const toggle=(id:string|number)=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const toggleAll=()=>setSelected(old=>all?old.filter(id=>!ids.includes(id)):[...new Set([...old,...ids])]);
 return <><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead className="sticky top-0 z-10 bg-[#151515] text-[10px] font-semibold uppercase tracking-[.14em] text-neutral-500"><tr>{selectable&&<th className="w-10 px-4 py-3"><input type="checkbox" checked={all} onChange={toggleAll} aria-label="Select all rows" className="size-3.5 accent-cyan-400"/></th>}{columns.map(c=><th key={String(c.key)} className={`px-3 py-3 ${c.className??""}`}>{c.label}</th>)}{rowActions&&<th className="px-4 py-3 text-right">Actions</th>}</tr></thead><tbody className="divide-y divide-white/[.08]">{rows.map(row=><tr key={row.id} className={`transition hover:bg-white/[.035] ${selected.includes(row.id)?"bg-cyan-400/[.045]":""}`}>{selectable&&<td className="px-4 py-3"><input type="checkbox" checked={selected.includes(row.id)} onChange={()=>toggle(row.id)} aria-label={`Select row ${row.id}`} className="size-3.5 accent-cyan-400"/></td>}{columns.map(c=><td key={String(c.key)} className={`px-3 py-3 text-xs text-slate-300 ${c.className??""}`}>{c.render?c.render(row):String(row[c.key]??"—")}</td>)}{rowActions&&<td className="px-4 py-3">{rowActions(row)}</td>}</tr>)}</tbody></table>{rows.length===0&&<EmptyState title={emptyTitle} description={emptyDescription}/>}</div><BulkBar count={selected.length} onClear={()=>setSelected([])}/></>;
}