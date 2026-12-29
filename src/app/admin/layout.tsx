import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <nav aria-label="Admin" className="flex gap-4 border-b border-white/10 p-4 text-sm">
        <Link href="/admin">Dashboard</Link>
        <Link href="/admin/anime">Anime</Link>
        <Link href="/admin/episodes">Episodes</Link>
        <Link href="/">View Site</Link>
      </nav>
      {children}
    </>
  );
}
