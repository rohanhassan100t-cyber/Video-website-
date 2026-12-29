import Navbar from "@/components/layout/Navbar";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <div className="pb-20 md:pb-10">{children}</div>
    </>
  );
}
