import Image from "next/image";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 60;
export const metadata = { title: "Fan Dub" };

export default async function FanDubPage() {
  const { data, error } = await createPublicClient()
    .from("anime")
    .select("id,anilist_id,title,cover_url,media_type,year")
    .eq("fan_dub", true)
    .order("title");
  if (error) throw new Error("Fan Dub catalogue could not be loaded");

  return (
    <main className="min-h-screen px-4 pb-10 pt-20 md:px-10">
      <div className="mb-6 flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-rose-500/15 text-rose-300">♫</div>
        <div><h1 className="text-2xl font-black">Fan Dub</h1><p className="text-sm text-neutral-400">Titles selected by the admin</p></div>
      </div>
      {!data?.length ? <p className="rounded-xl border border-white/10 bg-card p-6 text-neutral-400">No Fan Dub titles have been added yet.</p> : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
          {data.map((item) => (
            <Link key={item.id} href={item.anilist_id ? `/anime/${item.anilist_id}` : `/watch/${item.id}/1`} className="group min-w-0">
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-card">
                {item.cover_url ? <Image src={item.cover_url} alt={item.title} fill unoptimized className="object-cover transition duration-300 group-hover:scale-105" /> : <div className="grid h-full place-items-center text-sm text-neutral-500">{item.title}</div>}
                <span className="absolute left-2 top-2 rounded-full bg-rose-600 px-2 py-1 text-[10px] font-bold">FAN DUB</span>
              </div>
              <p className="mt-2 truncate text-sm font-semibold">{item.title}</p>
              <p className="text-xs text-neutral-400">{item.year ?? item.media_type ?? "Anime"}</p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
