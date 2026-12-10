import { describe, expect, it } from "vitest";
import { applyCorrection, currentFieldValue } from "./correction";
import { CORRECTION_FIELDS, fieldSupportsMethod, type PreviewAd } from "@shared/types";

const ad = {
  preview: { title: "Gammel overskrift", body: "Primær", description: "Beskr" },
} as PreviewAd;

describe("currentFieldValue", () => {
  it("reads the right field", () => {
    expect(currentFieldValue(ad, "headline")).toBe("Gammel overskrift");
    expect(currentFieldValue(ad, "primary_text")).toBe("Primær");
    expect(currentFieldValue(ad, "description")).toBe("Beskr");
    expect(currentFieldValue(ad, "other")).toBe("");
  });

  it("returns empty for the descriptive video fields", () => {
    for (const field of ["outro", "intro", "subtitles", "clip"] as const) {
      expect(currentFieldValue(ad, field)).toBe("");
    }
  });
});

describe("fieldSupportsMethod", () => {
  it("only the editable copy fields carry a method", () => {
    expect(fieldSupportsMethod("headline")).toBe(true);
    expect(fieldSupportsMethod("primary_text")).toBe(true);
    expect(fieldSupportsMethod("description")).toBe(true);
    for (const field of ["outro", "intro", "subtitles", "clip", "other"] as const) {
      expect(fieldSupportsMethod(field)).toBe(false);
    }
  });

  it("includes the new video fields in the canonical list", () => {
    expect(CORRECTION_FIELDS).toContain("outro");
    expect(CORRECTION_FIELDS).toContain("intro");
    expect(CORRECTION_FIELDS).toContain("subtitles");
    expect(CORRECTION_FIELDS).toContain("clip");
  });
});

describe("applyCorrection", () => {
  it("replace / append / prepend", () => {
    expect(applyCorrection("abc", "replace", "xyz")).toBe("xyz");
    expect(applyCorrection("abc", "append", "xyz")).toBe("abc xyz");
    expect(applyCorrection("abc", "prepend", "xyz")).toBe("xyz abc");
    expect(applyCorrection("", "append", "xyz")).toBe("xyz");
  });
});
