import { resolveConfig, type AppConfig } from "../../shared/config.js";

let cached: AppConfig | undefined;

/** The per-deploy config (brand + artists) from env, defaulting to Tajmer. */
export function loadConfig(): AppConfig {
  if (!cached) cached = resolveConfig(process.env);
  return cached;
}

/** The configured artist roster for this deploy. */
export function configuredArtists() {
  return loadConfig().artists;
}
