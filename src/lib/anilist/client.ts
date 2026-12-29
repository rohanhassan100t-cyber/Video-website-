import "server-only";
import { HOME_QUERY } from "./queries";
import type { HomeData } from "./types";

async function anilist<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`AniList ${res.status}`);
  const json = await res.json();
  return json.data as T;
}

export function getHomeData() {
  const now = new Date();
  const season = ["WINTER", "SPRING", "SUMMER", "FALL"][Math.floor(now.getUTCMonth() / 3)];
  return anilist<HomeData>(HOME_QUERY, { season, year: now.getUTCFullYear() });
}
