// Artist roster lives in config, not a database. A campaign belongs to an artist
// if its name contains any `match` string (case-insensitive). Add an artist by
// appending one row here — the sidebar, overview and routing all read from this.
export interface Artist {
  slug: string;
  name: string;
  match: string[];
}

export const ARTISTS: Artist[] = [
  { slug: "linda-p", name: "Linda P", match: ["Linda P"] },
  { slug: "jakob-thrane", name: "Jakob Thrane", match: ["Jakob Thrane"] },
  {
    slug: "nikolaj-stokholm",
    name: "Nikolaj Stokholm",
    match: ["Nikolaj Stokholm", "Nikolaj Stoholm", "Stokke"],
  },
  { slug: "mark-le-fevre", name: "Mark Le Fevre", match: ["Mark Le Fevre", "Le Fèvre"] },
  { slug: "r8dio", name: "r8Dio", match: ["r8Dio", "R8Dio"] },
  { slug: "thomas-warberg", name: "Thomas Warberg", match: ["Thomas Warberg", "Warberg"] },
];

export const ARTISTS_BY_SLUG: Record<string, Artist> = Object.fromEntries(
  ARTISTS.map((a) => [a.slug, a]),
);

/** Does a campaign name belong to this artist? Case-insensitive substring match. */
export function campaignMatchesArtist(campaignName: string, artist: Artist): boolean {
  const haystack = campaignName.toLowerCase();
  return artist.match.some((m) => haystack.includes(m.toLowerCase()));
}

/** Map of slug → artist for a given roster (defaults to the Tajmer roster). */
export function artistsBySlug(artists: Artist[] = ARTISTS): Record<string, Artist> {
  return Object.fromEntries(artists.map((a) => [a.slug, a]));
}

/** First artist (in `artists`, default Tajmer) whose match appears in the campaign name. */
export function artistForCampaign(campaignName: string, artists: Artist[] = ARTISTS): Artist | undefined {
  return artists.find((a) => campaignMatchesArtist(campaignName, a));
}

/**
 * Resolve an artist from a free-text name as written in the "Artist" column —
 * matches the display name or any `match` string, case-insensitive and
 * whitespace-tolerant. `artists` defaults to the Tajmer roster.
 */
export function artistForName(name: string, artists: Artist[] = ARTISTS): Artist | undefined {
  const needle = name.trim().toLowerCase();
  if (!needle) return undefined;
  return artists.find(
    (a) =>
      a.name.toLowerCase() === needle ||
      a.slug === needle ||
      a.match.some((m) => needle.includes(m.toLowerCase()) || m.toLowerCase().includes(needle)),
  );
}
