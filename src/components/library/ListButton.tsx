"use client";

import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { LIST_KEY, read, write, type Saved } from "@/lib/library";

export default function ListButton({ item }: { item: Saved }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(read<Saved>(LIST_KEY).some((s) => s.href === item.href));
  }, [item.href]);

  function toggle() {
    const rest = read<Saved>(LIST_KEY).filter((s) => s.href !== item.href);
    write(LIST_KEY, saved ? rest : [item, ...rest]);
    setSaved(!saved);
    toast.success(saved ? "Removed from My List" : "Added to My List");
  }

  return (
    <button onClick={toggle} aria-pressed={saved} className="flex items-center gap-2 rounded bg-white/20 px-4 py-2 font-semibold">
      {saved ? <Check size={18} /> : <Plus size={18} />} {saved ? "In My List" : "Add to My List"}
    </button>
  );
}
