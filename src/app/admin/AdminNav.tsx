"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/admin", label: "Dashboard", detail: "Overview" },
  { href: "/admin/anime", label: "Anime Library", detail: "Manage anime" },
  { href: "/admin/episodes", label: "Episodes", detail: "Episodes & individual sources" },
  { href: "/admin/blakite", label: "Blakite Links", detail: "Embed, stream & download URLs" },
  { href: "/admin/sources", label: "Five Sources", detail: "Global video players" },
  { href: "/admin/api-providers", label: "API Providers", detail: "Connect anime video APIs" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-2 px-3 pb-4 sm:grid-cols-4 lg:grid-cols-1">
      {nav.map((item) => {
        const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            className={`group flex min-h-14 flex-col justify-center rounded-xl border px-3 py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${active ? "border-red-500/50 bg-red-500/15 text-white shadow-lg shadow-red-950/20" : "border-white/10 bg-white/[.035] text-slate-300 hover:border-red-500/30 hover:bg-red-500/10 hover:text-white"}`}>
            <span className="text-sm font-bold">{item.label}</span>
            <span className={`mt-0.5 text-[11px] ${active ? "text-red-200" : "text-slate-500 group-hover:text-slate-300"}`}>{item.detail}</span>
          </Link>
        );
      })}
    </nav>
  );
}
