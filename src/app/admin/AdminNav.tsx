"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Clapperboard, Film, Link2, PanelsTopLeft, RadioTower, ChartNoAxesCombined, PanelsTopLeft as HomeLayout, Bug, SearchCheck, Images } from "lucide-react";

const nav = [
  { href: "/admin", label: "Dashboard", icon: PanelsTopLeft },
  { href: "/admin/anime", label: "Anime library", icon: Film },
  { href: "/admin/episodes", label: "Episodes", icon: Clapperboard },
  { href: "/admin/sources", label: "Video servers", icon: RadioTower },
  { href: "/admin/api-providers", label: "API providers", icon: Activity },
  { href: "/admin/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/admin/homepage", label: "Homepage Builder", icon: HomeLayout },
  { href: "/admin/player-errors", label: "Player Errors", icon: Bug },
  { href: "/admin/seo", label: "SEO Manager", icon: SearchCheck },
  { href: "/admin/media", label: "Media & Storage", icon: Images },
  { href: "/admin/blakite", label: "Legacy links", icon: Link2 },
];

export default function AdminNav() {
  const pathname = usePathname();
  return <nav aria-label="Admin navigation" className="grid grid-cols-3 gap-1.5 px-3 pb-4 sm:grid-cols-6 lg:grid-cols-1 lg:gap-1">
    {nav.map((item) => {
      const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
      const Icon = item.icon;
      return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
        className={`group flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${active ? "border-cyan-300/20 bg-cyan-400/10 text-white shadow-[inset_2px_0_0_#22d3ee]" : "border-transparent text-slate-400 hover:border-white/[.05] hover:bg-white/[.04] hover:text-white"}`}>
        <Icon size={17} className={active ? "shrink-0 text-cyan-300" : "shrink-0 text-slate-500 group-hover:text-slate-200"}/>
        <span className="truncate text-xs font-semibold sm:text-[13px]">{item.label}</span>
      </Link>;
    })}
  </nav>;
}
