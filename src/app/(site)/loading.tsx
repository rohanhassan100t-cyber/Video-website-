export default function Loading() {
  return (
    <main className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-[70dvh] bg-card" />
      <div className="flex gap-3 overflow-hidden px-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="aspect-[2/3] w-32 shrink-0 rounded-md bg-card md:w-48" />
        ))}
      </div>
    </main>
  );
}
