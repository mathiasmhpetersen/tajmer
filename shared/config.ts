import { ARTISTS, type Artist } from "./artists.js";

// Per-client config so the same codebase can be deployed once per customer.
// Everything here has a Tajmer default, so with no env set the app behaves
// exactly as before. A new client = a new Vercel project with these env vars set
// (BRAND_* + ARTISTS_JSON), plus their own Meta token, passwords and KV.

export interface BrandConfig {
  name: string;
  tagline: string;
  /** "R G B" triplet for the dark-mode accent (matches index.css --accent). */
  accent: string;
  /** "R G B" triplet for the light-mode accent. */
  accentLight: string;
  /** Logo image URL; when null the app shows an initial/mic badge. */
  logoUrl: string | null;
}

export interface AppConfig {
  brand: BrandConfig;
  artists: Artist[];
}

export const DEFAULT_BRAND: BrandConfig = {
  name: "Tajmer Booking",
  tagline: "Meta Ads",
  accent: "240 160 80",
  accentLight: "214 126 42",
  logoUrl: null,
};

export const DEFAULT_CONFIG: AppConfig = { brand: DEFAULT_BRAND, artists: ARTISTS };

function parseArtists(raw: string | undefined): Artist[] | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every(
        (a) =>
          a &&
          typeof (a as Artist).slug === "string" &&
          typeof (a as Artist).name === "string" &&
          Array.isArray((a as Artist).match),
      )
    ) {
      return parsed as Artist[];
    }
  } catch {
    /* fall through to default */
  }
  return null;
}

/**
 * Build the AppConfig from a bag of env strings (process.env on the server, or
 * the values Vite injects at build time on the client). Pure — unit-tested.
 */
export function resolveConfig(env: Record<string, string | undefined>): AppConfig {
  const brand: BrandConfig = {
    name: env.BRAND_NAME?.trim() || DEFAULT_BRAND.name,
    tagline: env.BRAND_TAGLINE?.trim() || DEFAULT_BRAND.tagline,
    accent: env.BRAND_ACCENT?.trim() || DEFAULT_BRAND.accent,
    accentLight: env.BRAND_ACCENT_LIGHT?.trim() || DEFAULT_BRAND.accentLight,
    logoUrl: env.BRAND_LOGO_URL?.trim() || null,
  };
  return { brand, artists: parseArtists(env.ARTISTS_JSON) ?? DEFAULT_CONFIG.artists };
}
