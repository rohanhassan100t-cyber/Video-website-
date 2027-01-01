"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/admin", label: "Dashboard", mark: "01" },
  { href: "/admin/anime", label: "Anime library", mark: "02" },
  { href: "/admin/episodes", label: "Episodes", mark: "03" },
  { href: "/admin/sources", label: "Video servers", mark: "04" },
  { href: "/admin/api-providers", label: "API providers", mark: "05" },
  { href: "/admin/blakite", label: "Legacy links", mark: "06" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-2 px-3 pb-4 sm:grid-cols-3 lg:grid-cols-1">
      {nav.map((item) => {
        const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            className={`group flex min-h-12 items-center gap-3 rounded-xl border px-3 py-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${active ? "border-rose-400/35 bg-gradient-to-r from-rose-500/20 to-orange-500/10 text-white shadow-lg shadow-rose-950/20" : "border-white/[.07] bg-white/[.025] text-slate-400 hover:border-white/15 hover:bg-white/[.06] hover:text-white"}`}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-[10px] font-black tracking-wider ${active ? "bg-rose-500 text-white" : "bg-white/[.06] text-slate-500 group-hover:text-slate-200"}`}>{item.mark}</span>
            <span className="min-w-0 truncate text-sm font-semibold">{item.label}</span>
            {active && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-rose-400" />}
          </Link>
        );
      })}
    </nav>
  );
}
