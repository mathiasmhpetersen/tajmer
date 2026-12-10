import { describe, expect, it } from "vitest";
import { collectApprovedAds } from "./preview-agent.js";
import type { PreviewAd, PreviewResponse, PreviewStatus } from "../../shared/types.js";

function ad(overrides: Partial<PreviewAd> & { adId: string; status: PreviewStatus }): PreviewAd {
  return {
    adName: `Ad ${overrides.adId}`,
    creativeId: `cr-${overrides.adId}`,
    effectiveStatus: "PAUSED",
    adsetName: "",
    startTime: null,
    endTime: null,
    campaignId: "camp-1",
    campaignName: "Marketingly: Kampagne",
    displayName: "Kampagne",
    preview: {
      iframeSrc: null,
      previewWidth: 335,
      previewHeight: 620,
      vertical: false,
      thumbnailUrl: null,
      videoUrl: null,
      isVideo: false,
      body: null,
      title: null,
      description: null,
      ctaType: null,
    },
    feedback: [],
    ...overrides,
  };
}

function response(ads: PreviewAd[]): PreviewResponse {
  return {
    role: "admin",
    artists: [
      {
        slug: "artist-1",
        name: "Kunstner 1",
        pendingCount: 0,
        campaigns: [{ campaignId: "camp-1", displayName: "Kampagne", ads }],
      },
    ],
  };
}

describe("collectApprovedAds", () => {
  it("returns only approved ads with no open corrections", () => {
    const data = response([
      ad({ adId: "1", status: "godkendt", approvedBy: "client", approvedAt: "2026-12-01T10:00:00Z" }),
      ad({ adId: "2", status: "afventer" }),
      ad({ adId: "3", status: "rettelser", approvedBy: "admin", approvedAt: "2026-12-02T10:00:00Z" }),
      ad({ adId: "4", status: "godkendt", approvedBy: "admin", approvedAt: "2026-12-03T10:00:00Z" }),
    ]);

    const result = collectApprovedAds(data);

    expect(result.map((a) => a.adId)).toEqual(["1", "4"]);
  });

  it("flattens the fields the agent needs", () => {
    const data = response([
      ad({
        adId: "42",
        adName: "Sommerannonce",
        creativeId: "cr-42",
        status: "godkendt",
        approvedBy: "client",
        approvedAt: "2026-12-05T09:30:00Z",
      }),
    ]);

    expect(collectApprovedAds(data)[0]).toEqual({
      adId: "42",
      adName: "Sommerannonce",
      artist: { slug: "artist-1", name: "Kunstner 1" },
      campaign: "Kampagne",
      creativeId: "cr-42",
      approvedBy: "client",
      approvedAt: "2026-12-05T09:30:00Z",
      currentCreative: true,
    });
  });

  it("skips a godkendt ad without an approval record (defensive)", () => {
    const data = response([ad({ adId: "9", status: "godkendt" })]);
    expect(collectApprovedAds(data)).toEqual([]);
  });

  it("defaults a missing approvedAt to null", () => {
    const data = response([ad({ adId: "7", status: "godkendt", approvedBy: "admin" })]);
    const [row] = collectApprovedAds(data);
    expect(row.approvedAt).toBeNull();
    expect(row.currentCreative).toBe(true);
  });
});
