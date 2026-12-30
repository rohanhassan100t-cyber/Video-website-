export type Media = {
  id: number;
  idMal?: number | null;
  title: { english: string | null; romaji: string };
  coverImage: { extraLarge: string; large: string };
  bannerImage: string | null;
  description: string | null;
  genres: string[];
  averageScore: number | null;
  format: string | null;
  seasonYear: number | null;
};

export type HomeData = Record<"trending" | "season" | "top" | "action" | "romance" | "fantasy", { media: Media[] }>;
