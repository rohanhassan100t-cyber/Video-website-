import type { ReactNode } from "react";
export default function FilterBar({children, className=""}:{children:ReactNode;className?:string}) {
 return <form className={`grid gap-2 rounded-xl border border-white/[.07] bg-white/[.025] p-3 sm:grid-cols-2 lg:grid-cols-4 ${className}`}>{children}</form>;
}