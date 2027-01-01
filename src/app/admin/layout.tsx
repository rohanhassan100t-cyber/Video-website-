import Link from "next/link";
import { Search, Bell, ExternalLink } from "lucide-react";
import AdminNav from "@/app/admin/AdminNav";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-[#0b1220] text-slate-100 lg:flex">
      <aside className="z-30 border-b border-white/[.06] bg-[#101b30] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[244px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r lg:border-white/[.06]">
        <Link href="/admin" className="flex items-center gap-3 px-5 py-5">
          <span className="grid size-10 place-items-center rounded-xl bg-cyan-500 text-lg font-black text-[#071323] shadow-lg shadow-cyan-950/40">V</span>
          <span><span className="block text-base font-bold tracking-tight text-white">VidBinge</span><span className="mt-0.5 block text-[9px] font-bold tracking-[.2em] text-slate-500">ADMIN STUDIO</span></span>
        </Link>
        <p className="px-5 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Workspace</p>
        <AdminNav />
        <div className="hidden flex-1 lg:block" />
        <div className="hidden p-4 lg:block">
          <Link href="/" className="flex items-center justify-between rounded-xl border border-white/[.07] bg-white/[.035] px-3.5 py-3 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/30 hover:bg-cyan-400/5 hover:text-white">
            <span>Open website</span><ExternalLink size={14}/>
          </Link>
          <p className="mt-3 text-center text-[9px] tracking-[.18em] text-slate-600">VIDBINGE MANAGEMENT</p>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-[68px] items-center justify-between gap-3 border-b border-white/[.06] bg-[#0b1220]/90 px-4 backdrop-blur-xl sm:px-7">
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-300">Control room</p><p className="mt-1 truncate text-sm font-semibold text-slate-200">Content management</p></div>
          <div className="flex items-center gap-2 sm:gap-3">
            <form action="/admin/anime" className="hidden sm:block"><label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input name="q" placeholder="Search anime..." aria-label="Search anime" className="h-9 w-44 rounded-xl border border-white/[.07] bg-[#16243a] pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/50 lg:w-60"/></label></form>
            <Link href="/admin/sources" aria-label="Server status" title="Server status" className="grid size-9 place-items-center rounded-xl border border-white/[.07] bg-[#16243a] text-slate-300 transition hover:border-cyan-400/30 hover:text-cyan-200"><Bell size={16}/></Link>
            <span className="flex h-9 items-center gap-2 rounded-xl border border-white/[.07] bg-[#16243a] px-2.5 text-xs font-semibold text-slate-200"><span className="grid size-6 place-items-center rounded-full bg-cyan-400 text-[10px] font-black text-[#071323]">A</span><span className="hidden sm:inline">Admin</span></span>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
