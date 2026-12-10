import type { VercelRequest, VercelResponse } from "@vercel/node";
import { guard } from "../../_lib/auth.js";
import { readJsonBody, sendError, setCache } from "../../_lib/http.js";
import { createBatchCorrection, KVError } from "../../_lib/kv.js";
import { fireRoutine } from "../../_lib/routine.js";
import {
  CORRECTION_FIELDS,
  fieldSupportsMethod,
  type ApproveItem,
  type CorrectionField,
  type CorrectionMethod,
} from "../../../shared/types.js";

const METHODS: CorrectionMethod[] = ["replace", "append", "prepend"];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const session = guard(req, res);
  if (!session) return;
  setCache(res, true);

  const body = readJsonBody(req);
  const artistSlug = typeof body.artistSlug === "string" ? body.artistSlug : "";
  const field = body.field as CorrectionField;
  const method = (body.method as CorrectionMethod) ?? "replace";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const items = Array.isArray(body.items) ? (body.items as ApproveItem[]) : [];

  if (!artistSlug) return res.status(400).json({ error: "Mangler artistSlug" });
  if (!CORRECTION_FIELDS.includes(field)) return res.status(400).json({ error: "Ugyldigt felt" });
  if (fieldSupportsMethod(field) && !METHODS.includes(method)) {
    return res.status(400).json({ error: "Ugyldig metode" });
  }
  if (!text) return res.status(400).json({ error: "Rettelsen må ikke være tom" });
  if (items.length === 0) return res.status(400).json({ error: "Vælg mindst én annonce" });

  try {
    const batch = await createBatchCorrection({
      artistSlug,
      field,
      method: fieldSupportsMethod(field) ? method : "replace",
      text,
      items: items.map((i) => ({ adId: i.adId, creativeId: i.creativeId ?? null })),
      role: session.role,
    });
    // One routine call for the whole batch (never one per correction).
    const routine = await fireRoutine({
      event: "rettelse",
      adIds: batch.adIds,
      batchId: batch.batchId,
      role: session.role,
      at: batch.createdAt,
    });
    return res
      .status(200)
      .json({ ok: true, batchId: batch.batchId, count: items.length, routine });
  } catch (err) {
    if (err instanceof KVError) return res.status(503).json({ error: err.message });
    return sendError(res, err);
  }
}
