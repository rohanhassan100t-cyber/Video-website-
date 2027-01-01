import Link from "next/link";
import AdminNav from "@/app/admin/AdminNav";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-[#070a12] text-slate-100 lg:flex">
      <aside className="relative z-30 border-b border-white/[.07] bg-[#0b101b] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[268px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r lg:border-white/[.07]">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 via-red-600 to-orange-600 text-lg font-black shadow-xl shadow-rose-950/30">V</div>
          <div className="min-w-0"><p className="text-base font-extrabold tracking-wide text-white">VidBinge</p><p className="mt-0.5 text-[10px] font-bold tracking-[.2em] text-slate-500">ADMIN STUDIO</p></div>
          <span className="ml-auto rounded-full border border-emerald-400/15 bg-emerald-400/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300">Admin</span>
        </div>
        <div className="px-5 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[.22em] text-slate-600">Workspace</div>
        <AdminNav />
        <div className="hidden flex-1 lg:block" />
        <div className="hidden p-4 lg:block">
          <Link href="/" className="flex items-center justify-between rounded-xl border border-white/[.08] bg-white/[.035] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-white">
            <span>Open website</span><span aria-hidden="true">↗</span>
          </Link>
          <p className="mt-3 text-center text-[10px] text-slate-600">VIDBINGE MANAGEMENT</p>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-[62px] items-center justify-between border-b border-white/[.07] bg-[#070a12]/90 px-4 backdrop-blur-xl sm:px-7">
          <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Control room</p><p className="mt-0.5 text-sm font-semibold text-slate-200">Content & streaming management</p></div>
          <Link href="/" className="rounded-xl border border-white/10 bg-white/[.035] px-3.5 py-2 text-xs font-bold text-slate-300 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-white">View site</Link>
        </header>
        {children}
      </div>
    </div>
  );
}
