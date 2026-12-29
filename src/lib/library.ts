export type Saved = { href: string; title: string; cover: string | null; note?: string };
export type Progress = Saved & { key: string; time: number; duration: number; completed: boolean; updatedAt: number };

export const LIST_KEY = "vidbinge:list";
export const PROGRESS_KEY = "vidbinge:progress";

export function read<T>(key: string): T[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function write<T>(key: string, value: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function saveProgress(entry: Progress) {
  write(PROGRESS_KEY, [entry, ...read<Progress>(PROGRESS_KEY).filter((p) => p.key !== entry.key)].slice(0, 50));
}
