"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Clapperboard, Home, LayoutGrid, Search, Tv, Mic2 } from "lucide-react";

const links = [
  { href: "/", label: "Home", icon: Home },
  { href: "/browse", label: "Anime", icon: LayoutGrid },
  { href: "/movies", label: "Movies", icon: Clapperboard },
  { href: "/series", label: "TV Series", icon: Tv },\n  { href: "/fan-dub", label: "Fan Dub", icon: Mic2 },
  { href: "/my-list", label: "My List", icon: Bookmark },
  { href: "/search", label: "Search", icon: Search },
];

export default function Navbar() {
  const path = usePathname();
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 flex items-center gap-8 bg-gradient-to-b from-black/90 to-transparent px-4 py-3 md:px-10">
        <Link href="/" className="text-2xl font-black text-brand">VidBinge</Link>
        <nav aria-label="Main" className="hidden gap-6 text-sm md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? "font-semibold text-white" : "text-neutral-400 hover:text-white"}>{l.label}</Link>
          ))}
        </nav>
      </header>
      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-7 border-t border-white/10 bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex flex-col items-center gap-1 py-2 text-[10px] ${path === href ? "text-brand" : "text-neutral-400"}`}>
            <Icon size={19} /> {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
