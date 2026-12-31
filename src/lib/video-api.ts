import "server-only";

export type VideoApiProvider = {
  id: number;
  name: string;
  endpoint: string;
  videoPath: string;
  labelPath: string;
  mode: "embed" | "file";
  enabled: boolean;
};

function readPath(value: unknown, path: string): unknown {
  if (!path.trim()) return value;
  return path.split(".").reduce<unknown>((current, key) => {
    if (current == null || typeof current !== "object") return undefined;
    if (Array.isArray(current) && /^\d+$/.test(key)) return current[Number(key)];
    return (current as Record<string, unknown>)[key];
  }, value);
}

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(anilistId|malId|episode|type)\}/g, (_, key: string) => encodeURIComponent(values[key] ?? ""));
}

export async function resolveVideoApiSources(providers: VideoApiProvider[], values: { anilistId: number; malId: number; episode: number }) {
  const found: { id: number; label: string; video_url: string; kind: "embed" | "file" }[] = [];
  for (const provider of providers.filter((item) => item.enabled && item.endpoint && item.videoPath).slice(0, 5)) {
    for (const type of ["sub", "dub"]) {
      try {
        const endpoint = fill(provider.endpoint, { anilistId: String(values.anilistId), malId: String(values.malId), episode: String(values.episode), type });
        const parsed = new URL(endpoint);
        if (parsed.protocol !== "https:") continue;
        const response = await fetch(parsed, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(7000) });
        if (!response.ok) continue;
        const payload: unknown = await response.json();
        const raw = readPath(payload, provider.videoPath);
        const urls = Array.isArray(raw) ? raw : [raw];
        for (const item of urls) {
          const url = typeof item === "string" ? item : item && typeof item === "object" ? String((item as Record<string, unknown>).url ?? "") : "";
          if (!/^https:\/\//i.test(url)) continue;
          const labelValue = provider.labelPath ? readPath(payload, provider.labelPath) : null;
          const label = typeof labelValue === "string" && labelValue.trim() ? labelValue.trim() : provider.name;
          found.push({ id: 50000 + provider.id * 10 + (type === "dub" ? 1 : 0) + found.length, label: `${label} (${type.toUpperCase()})`, video_url: url, kind: provider.mode ?? "embed" });
        }
      } catch {
        // A failed provider is skipped so the next enabled provider can be tried.
      }
    }
  }
  return found;
}
