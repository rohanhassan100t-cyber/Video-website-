export const HOME_QUERY = `
query ($season: MediaSeason, $year: Int) {
  trending: Page(perPage: 18) { media(type: ANIME, isAdult: false, sort: TRENDING_DESC) { ...card } }
  season: Page(perPage: 18) { media(type: ANIME, isAdult: false, season: $season, seasonYear: $year, sort: POPULARITY_DESC) { ...card } }
  top: Page(perPage: 18) { media(type: ANIME, isAdult: false, sort: SCORE_DESC) { ...card } }
  action: Page(perPage: 18) { media(type: ANIME, isAdult: false, genre: "Action", sort: POPULARITY_DESC) { ...card } }
  romance: Page(perPage: 18) { media(type: ANIME, isAdult: false, genre: "Romance", sort: POPULARITY_DESC) { ...card } }
  fantasy: Page(perPage: 18) { media(type: ANIME, isAdult: false, genre: "Fantasy", sort: POPULARITY_DESC) { ...card } }
}
fragment card on Media {
  id
  title { english romaji }
  coverImage { extraLarge large }
  bannerImage
  description(asHtml: false)
  genres
  averageScore
  format
  seasonYear
}`;
