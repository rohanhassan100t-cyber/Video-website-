import "server-only";

export type VideoApiProvider = {
  id: number;
  name: string;
  endpoint: string;
  videoPath: string;
  labelPath: string;
  mode: "embed" | "file" | "anivexa";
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

type ResolvedSource = { id: number; label: string; video_url: string; kind: "embed" | "file" };

async function resolveAnivexa(provider: VideoApiProvider, anilistId: number, episodeNumber: number): Promise<ResolvedSource[]> {
  const base = new URL(provider.endpoint.endsWith("/") ? provider.endpoint : provider.endpoint + "/");
  if (base.protocol !== "https:") return [];
  const listUrl = new URL(`episodes/${anilistId}`, base);
  const listResponse = await fetch(listUrl, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (!listResponse.ok) return [];
  const catalog: unknown = await listResponse.json();
  if (!catalog || typeof catalog !== "object") return [];

  const providerEntries = Object.entries(catalog as Record<string, unknown>)
    .filter(([key, value]) => key !== "mappings" && key !== "page" && key !== "type" && value && typeof value === "object")
    .slice(0, 14);

  const requests = providerEntries.flatMap(([providerKey, raw]) => {
    const record = raw as Record<string, unknown>;
    const episodes = record.episodes && typeof record.episodes === "object" ? record.episodes as Record<string, unknown> : {};
    return (["sub", "dub"] as const).flatMap((audio) => {
      const list = Array.isArray(episodes[audio]) ? episodes[audio] as unknown[] : [];
      return list.filter((item) => item && typeof item === "object" && Number((item as Record<string, unknown>).number) === episodeNumber)
        .map((item) => ({ providerKey, audio, item: item as Record<string, unknown> }));
    });
  });

  const results = await Promise.all(requests.map(async ({ providerKey, audio, item }) => {
    try {
      const relative = String(item.id ?? "");
      if (!relative || relative.startsWith("//") || /^https?:/i.test(relative)) return [];
      const watchUrl = new URL(relative.replace(/^\/+/, ""), base);
      if (watchUrl.origin !== base.origin || !watchUrl.pathname.startsWith("/watch/")) return [];
      const response = await fetch(watchUrl, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (!response.ok) return [];
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object") return [];
      const streams = (payload as Record<string, unknown>).streams;
      if (!Array.isArray(streams)) return [];
      return streams.flatMap((rawStream, index) => {
        if (!rawStream || typeof rawStream !== "object") return [];
        const stream = rawStream as Record<string, unknown>;
        const url = typeof stream.url === "string" ? stream.url : "";
        if (!url.startsWith("https://") || stream.isActive === false) return [];
        const type = String(stream.type ?? "").toLowerCase();
        const server = typeof stream.server === "string" && stream.server.trim() ? stream.server.trim() : providerKey;
        return [{
          id: 60000 + provider.id * 1000 + requests.length * 10 + index + (audio === "dub" ? 500 : 0),
          label: `Anivexa · ${providerKey} · ${server} (${audio.toUpperCase()})`,
          video_url: url,
          kind: type === "embed" ? "embed" as const : "file" as const,
        }];
      });
    } catch {
      return [];
    }
  }));
  return results.flat();
}

export async function resolveVideoApiSources(providers: VideoApiProvider[], values: { anilistId: number; malId: number; episode: number }) {
  const found: ResolvedSource[] = [];
  for (const provider of providers.filter((item) => item.enabled && item.endpoint && (item.mode === "anivexa" || item.videoPath)).slice(0, 5)) {
    if (provider.mode === "anivexa") {
      try {
        found.push(...await resolveAnivexa(provider, values.anilistId, values.episode));
      } catch {
        // Leave existing player sources available when Anivexa is unavailable.
      }
      continue;
    }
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
          if (!url.startsWith("https://")) continue;
          const labelValue = provider.labelPath ? readPath(payload, provider.labelPath) : null;
          const label = typeof labelValue === "string" && labelValue.trim() ? labelValue.trim() : provider.name;
          found.push({ id: 50000 + provider.id * 10 + (type === "dub" ? 1 : 0) + found.length, label: `${label} (${type.toUpperCase()})`, video_url: url, kind: provider.mode === "file" ? "file" : "embed" });
        }
      } catch {
        // A failed provider is skipped so the next enabled provider can be tried.
      }
    }
  }
  return found;
}
