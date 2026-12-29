import type { Metadata } from "next";
import Library from "@/components/library/Library";

export const metadata: Metadata = { title: "My List" };

export default function MyListPage() {
  return (
    <main className="pt-20">
      <h1 className="mb-4 px-4 text-2xl font-bold md:px-10">My List</h1>
      <Library full />
    </main>
  );
}
