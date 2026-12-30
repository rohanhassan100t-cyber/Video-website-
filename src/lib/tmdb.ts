import "server-only";

type TmdbResult = {
  media_type?: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
};

type TmdbSearchResponse = { results?: TmdbResult[] };

export type TmdbArtwork = {
  posterUrl: string | null;
  backdropUrl: string | null;
};

/**
 * Looks up TMDB artwork only when the result title exactly matches.
 * TMDB is used for metadata artwork, never as a video/stream source.
 */
export async function getTmdbArtwork(title: string, year?: number | null): Promise<TmdbArtwork | null> {
  const token = process.env.TMDB_API_READ_ACCESS_TOKEN;
  const cleanTitle = title.trim();
  if (!token || !cleanTitle) return null;

  const params = new URLSearchParams({
    query: cleanTitle,
    include_adult: "false",
    language: "en-US",
  });
  if (year && Number.isInteger(year)) params.set("year", String(year));

  try {
    const response = await fetch(`https://api.themoviedb.org/3/search/multi?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;

    const data = (await response.json()) as TmdbSearchResponse;
    const normalized = cleanTitle.toLocaleLowerCase();
    const match = (data.results ?? []).find((item) => {
      if (item.media_type !== "movie" && item.media_type !== "tv") return false;
      const candidate = (item.title ?? item.name ?? "").trim().toLocaleLowerCase();
      return candidate === normalized;
    });
    if (!match) return null;

    return {
      posterUrl: match.poster_path ? `https://image.tmdb.org/t/p/w500${match.poster_path}` : null,
      backdropUrl: match.backdrop_path ? `https://image.tmdb.org/t/p/w1280${match.backdrop_path}` : null,
    };
  } catch {
    return null;
  }
}
