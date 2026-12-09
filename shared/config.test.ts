import { describe, expect, it } from "vitest";
import { DEFAULT_BRAND, resolveConfig } from "./config.js";
import { ARTISTS } from "./artists.js";

describe("resolveConfig", () => {
  it("falls back to the Tajmer defaults when no env is set", () => {
    const c = resolveConfig({});
    expect(c.brand).toEqual(DEFAULT_BRAND);
    expect(c.artists).toBe(ARTISTS);
  });

  it("overrides brand fields from env", () => {
    const c = resolveConfig({ BRAND_NAME: "Kunde To", BRAND_ACCENT: "80 160 240", BRAND_LOGO_URL: "https://x/logo.png" });
    expect(c.brand.name).toBe("Kunde To");
    expect(c.brand.accent).toBe("80 160 240");
    expect(c.brand.logoUrl).toBe("https://x/logo.png");
    // Unset fields keep their defaults.
    expect(c.brand.accentLight).toBe(DEFAULT_BRAND.accentLight);
  });

  it("parses a valid ARTISTS_JSON roster", () => {
    const roster = [{ slug: "artist-x", name: "Artist X", match: ["Artist X"] }];
    const c = resolveConfig({ ARTISTS_JSON: JSON.stringify(roster) });
    expect(c.artists).toEqual(roster);
  });

  it("ignores malformed ARTISTS_JSON and keeps the default roster", () => {
    expect(resolveConfig({ ARTISTS_JSON: "not json" }).artists).toBe(ARTISTS);
    expect(resolveConfig({ ARTISTS_JSON: "[]" }).artists).toBe(ARTISTS);
    expect(resolveConfig({ ARTISTS_JSON: '[{"slug":"x"}]' }).artists).toBe(ARTISTS);
  });
});
