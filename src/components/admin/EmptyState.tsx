import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
export default function EmptyState({title="Nothing here yet",description,action,icon}:{title?:string;description?:string;action?:ReactNode;icon?:ReactNode}) {
 return <div className="flex flex-col items-center justify-center px-6 py-14 text-center"><span className="mb-3 grid size-11 place-items-center rounded-2xl border border-white/[.07] bg-white/[.035] text-slate-500">{icon??<Inbox size={20}/>}</span><h3 className="text-sm font-semibold text-slate-200">{title}</h3>{description&&<p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{description}</p>}{action&&<div className="mt-4">{action}</div>}</div>;
}