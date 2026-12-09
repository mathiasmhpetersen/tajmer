import { resolveConfig } from "@shared/config";
import { artistsBySlug } from "@shared/artists";

// Per-client brand + roster, resolved at build time from the env bag Vite
// injects as __APP_ENV__ (see vite.config.ts). Defaults to Tajmer.
declare const __APP_ENV__: Record<string, string | undefined> | undefined;

const config = resolveConfig(typeof __APP_ENV__ !== "undefined" ? __APP_ENV__ : {});

export const BRAND = config.brand;
export const ARTISTS = config.artists;
export const ARTISTS_BY_SLUG = artistsBySlug(config.artists);

// Apply the brand accent as a CSS variable override (dark + light), so a client
// can re-colour the app purely from env without touching the stylesheet.
if (typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = `:root,.dark{--accent:${BRAND.accent}}.light{--accent:${BRAND.accentLight}}`;
  document.head.appendChild(style);
}
