import "server-only";
import type { Media } from "./types";

const CARD = `id idMal title { english romaji } coverImage { extraLarge large } bannerImage description(asHtml: false) genres averageScore format seasonYear`;

export const GENRES = ["Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"];
export const FORMATS = ["TV", "MOVIE", "OVA", "ONA", "SPECIAL"];
export const STATUSES = ["RELEASING", "FINISHED", "NOT_YET_RELEASED"];
export const SORTS: Record<string, string> = { POPULARITY_DESC: "Popular", TRENDING_DESC: "Trending", SCORE_DESC: "Top Rated", START_DATE_DESC: "Newest" };

export type Detail = Media & {
  episodes: number | null;
  status: string | null;
  studios: { nodes: { name: string }[] };
  trailer: { id: string; site: string } | null;
  characters: { nodes: { id: number; name: { full: string }; image: { medium: string } }[] };
  staff: { edges: { role: string; node: { id: number; name: { full: string } } }[] };
  relations: { nodes: (Media & { type: string; isAdult: boolean })[] };
  recommendations: { nodes: { mediaRecommendation: (Media & { isAdult: boolean }) | null }[] };
};

export class NotFoundError extends Error {}

async function request<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 404) throw new NotFoundError();
  if (!res.ok) throw new Error(`AniList ${res.status}`);
  return (await res.json()).data as T;
}

export async function browse(variables: { page?: number; search?: string; genre?: string; year?: number; format?: string; status?: string; sort?: string }) {
  const data = await request<{ Page: { pageInfo: { hasNextPage: boolean }; media: Media[] } }>(
    `query ($page: Int, $search: String, $genre: String, $year: Int, $format: MediaFormat, $status: MediaStatus, $sort: [MediaSort]) {
      Page(page: $page, perPage: 24) {
        pageInfo { hasNextPage }
        media(type: ANIME, isAdult: false, search: $search, genre: $genre, seasonYear: $year, format: $format, status: $status, sort: $sort) { ${CARD} }
      }
    }`,
    variables,
  );
  return data.Page;
}

export async function getDetail(id: number) {
  const data = await request<{ Media: Detail }>(
    `query ($id: Int) {
      Media(id: $id, type: ANIME, isAdult: false) {
        ${CARD} episodes status
        studios(isMain: true) { nodes { name } }
        trailer { id site }
        characters(perPage: 12, sort: [ROLE, RELEVANCE]) { nodes { id name { full } image { medium } } }
        staff(perPage: 8) { edges { role node { id name { full } } } }
        relations { nodes { ${CARD} type isAdult } }
        recommendations(perPage: 12, sort: RATING_DESC) { nodes { mediaRecommendation { ${CARD} isAdult } } }
      }
    }`,
    { id },
  );
  return data.Media;
}
