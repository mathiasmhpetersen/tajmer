import type { PreviewResponse, Role } from "../../shared/types.js";

/**
 * Shared shaping of Preview data for the kunde-bot (MCP + the read-only
 * /api/preview/feedback/open endpoint). Pure functions over a PreviewResponse
 * so they're trivially testable without hitting Meta/KV.
 */

/** One approved ad, flattened for the agent. */
export interface ApprovedAd {
  adId: string;
  adName: string;
  artist: { slug: string; name: string };
  campaign: string;
  creativeId: string | null;
  /** Who approved it — "client" (Tajmer) or "admin" (Marketingly). */
  approvedBy: Role;
  approvedAt: string | null;
  /**
   * Whether the standing approval covers the creative that's live right now.
   * Approvals are keyed by creative id in KV (see kv.ts), so replacing an ad's
   * creative drops the approval and the ad is no longer "godkendt" — i.e. this
   * is always true for the ads returned here. Surfaced explicitly so the agent
   * doesn't have to know the storage internals.
   */
  currentCreative: boolean;
}

/**
 * Ads that are approved and have no open corrections — the "godkendt" ads.
 * (buildPreview marks an ad "godkendt" only when it has an approval for the
 * current creative AND no unresolved corrections.)
 */
export function collectApprovedAds(data: PreviewResponse): ApprovedAd[] {
  const ads: ApprovedAd[] = [];
  for (const artist of data.artists) {
    for (const campaign of artist.campaigns) {
      for (const ad of campaign.ads) {
        if (ad.status !== "godkendt" || !ad.approvedBy) continue;
        ads.push({
          adId: ad.adId,
          adName: ad.adName,
          artist: { slug: artist.slug, name: artist.name },
          campaign: campaign.displayName,
          creativeId: ad.creativeId,
          approvedBy: ad.approvedBy,
          approvedAt: ad.approvedAt ?? null,
          currentCreative: Boolean(ad.approvedBy),
        });
      }
    }
  }
  return ads;
}
