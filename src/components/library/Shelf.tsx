import Link from "next/link";
import type { Saved } from "@/lib/library";

export default function Shelf({ title, items }: { title: string; items: Saved[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="px-4 text-lg font-bold md:px-10">{title}</h2>
      <ul className="flex gap-3 overflow-x-auto px-4 py-4 md:px-10">
        {items.map((item) => (
          <li key={item.href} className="w-32 shrink-0 md:w-48">
            <Link href={item.href} className="block transition hover:scale-105">
              <div className="grid aspect-[2/3] place-items-center overflow-hidden rounded-md bg-card text-center text-sm">
                {item.cover ? <img src={item.cover} alt={item.title} loading="lazy" className="size-full object-cover" /> : <span className="p-2">{item.title}</span>}
              </div>
              <p className="mt-2 truncate text-sm">{item.title}</p>
              {item.note && <p className="text-xs text-neutral-400">{item.note}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
