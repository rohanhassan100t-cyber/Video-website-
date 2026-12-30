import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

const nav = [
  { href: "/admin", label: "Overview", short: "Dashboard" },
  { href: "/admin/anime", label: "Anime Library", short: "Anime" },
  { href: "/admin/episodes", label: "Episodes & Sources", short: "Episodes" },
  { href: "/admin/sources", label: "Global Video Sources", short: "5 Sources" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-[#080b14] text-slate-100 lg:flex">
      <aside className="border-b border-white/10 bg-[#0d1220] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-red-500 to-rose-700 text-lg font-black shadow-lg shadow-red-950/40">V</div>
          <div><p className="text-base font-bold tracking-wide">VidBinge</p><p className="text-xs text-slate-500">CONTROL CENTER</p></div>
        </div>
        <div className="px-5 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Workspace</div>
        <nav aria-label="Admin" className="flex gap-2 overflow-x-auto px-3 pb-4 lg:flex-col">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="whitespace-nowrap rounded-xl border border-white/5 bg-white/[.03] px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-white">
              <span className="lg:hidden">{item.short}</span><span className="hidden lg:inline">{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden p-4 lg:block">
          <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4">
            <p className="text-sm font-semibold">Admin workspace</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">Manage your catalogue, episodes and video visibility.</p>
            <Link href="/" className="mt-4 inline-flex w-full justify-center rounded-xl border border-white/10 px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-white/5">View website</Link>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#080b14]/90 px-4 py-3 backdrop-blur-xl sm:px-7">
          <div><p className="text-xs font-medium text-slate-500">VIDBINGE / ADMIN</p><p className="text-sm font-semibold text-slate-200">Management panel</p></div>
          <Link href="/" className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-red-500/40 hover:text-white">View site</Link>
        </header>
        {children}
      </div>
    </div>
  );
}
