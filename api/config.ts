import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadConfig } from "./_lib/app-config.js";

/**
 * Public, non-sensitive config for this deploy: brand (name, accent, logo) and
 * the artist roster. Not secret — the login screen needs the brand before auth.
 */
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "public, max-age=300");
  return res.status(200).json(loadConfig());
}
