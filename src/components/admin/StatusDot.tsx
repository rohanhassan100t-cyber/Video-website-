export type StatusTone="online"|"offline"|"warning"|"neutral";
export default function StatusDot({status,label}:{status:StatusTone;label?:string}) {
 const styles={online:"bg-emerald-400 shadow-[0_0_10px_#34d399]",offline:"bg-rose-400 shadow-[0_0_10px_#fb7185]",warning:"bg-amber-400 shadow-[0_0_10px_#fbbf24]",neutral:"bg-slate-500"};
 return <span className="inline-flex items-center gap-2 text-xs text-slate-300"><i className={`size-2 shrink-0 rounded-full ${styles[status]}`}/>{label??status}</span>;
}