import type { Role } from "../../shared/types.js";

/**
 * Fire-and-report the Marketingly "Claude" routine when a correction is saved
 * or an ad is approved in Preview.
 *
 * Design constraints (from the spec):
 *  - ONE POST per saved batch (a bulk correction, a bulk approve) — never one
 *    call per correction/ad. The caller is responsible for grouping; this
 *    helper sends exactly one request per invocation.
 *  - The bearer token lives ONLY in `TAJMER_ROUTINE_TOKEN` on the server and is
 *    sent only in the `Authorization` header. It is never returned to the
 *    caller, so it can never be serialised into an HTTP response to the browser.
 *  - The routine id is read from `TAJMER_ROUTINE_ID` (not hard-coded). If either
 *    the token or the id is missing, the endpoint is not called and we log it
 *    once per process.
 *  - No automatic retry: the endpoint has no idempotency, so a retry could
 *    double-fire. On a 429 we log and tell the UI "Claude tager den ved næste
 *    kørsel"; on any other failure we swallow the error (saving must still
 *    succeed) and let Claude pick the change up on its next scheduled run.
 */

const ROUTINE_BASE = "https://api.anthropic.com/v1/claude_code/routines";

const FIRE_TIMEOUT_MS = 5000;

/** Log a missing-config warning at most once per process (avoids log spam). */
let configWarned = false;
function warnMissingConfigOnce(missing: string): void {
  if (configWarned) return;
  configWarned = true;
  console.warn(`[routine] ${missing} ikke sat — springer Claude-kaldet over`);
}

export type RoutineEvent = "rettelse" | "godkendt";

export interface RoutineFireInput {
  event: RoutineEvent;
  /** The ad id(s) this event covers. */
  adIds: string[];
  /** The created correction id(s) — omit for approvals (none) or a batch. */
  feedbackIds?: string[];
  /** A bulk-correction batch id; used in place of per-correction ids. */
  batchId?: string;
  /** Who triggered it — "client" (kunde) or "admin" (Marketingly). */
  role: Role;
  /** ISO timestamp of the event; defaults to now. */
  at?: string;
}

export interface RoutineResult {
  /** The call was attempted and the endpoint answered 429 (rate-limited). */
  rateLimited: boolean;
}

/** Human-readable event line sent as the routine's `text` payload. */
export function routineText(input: RoutineFireInput): string {
  const at = input.at ?? new Date().toISOString();
  const ids = input.batchId ? [input.batchId] : input.feedbackIds ?? [];
  return [
    input.event,
    `adId=${input.adIds.join(";") || "-"}`,
    `feedbackId=${ids.join(";") || "-"}`,
    `rolle=${input.role}`,
    `tidspunkt=${at}`,
  ].join(", ");
}

export async function fireRoutine(input: RoutineFireInput): Promise<RoutineResult> {
  const token = process.env.TAJMER_ROUTINE_TOKEN;
  const routineId = process.env.TAJMER_ROUTINE_ID;
  // Not configured on this deploy — nothing to fire, and never a hard error.
  // Log once (per process) which var is missing so it's not silent, but don't
  // spam the log on every save.
  if (!token || !routineId) {
    const missing = [!token && "TAJMER_ROUTINE_TOKEN", !routineId && "TAJMER_ROUTINE_ID"]
      .filter(Boolean)
      .join(" + ");
    warnMissingConfigOnce(missing);
    return { rateLimited: false };
  }

  const url = `${ROUTINE_BASE}/${routineId}/fire`;
  const body = JSON.stringify({ text: routineText(input) });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FIRE_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body,
      signal: controller.signal,
    });
    if (res.status === 429) {
      // No idempotency on the endpoint → never auto-retry. Claude's scheduled
      // run picks the change up next time; the UI shows "Claude tager den ved
      // næste kørsel".
      console.warn("[routine] fire rate-limited (429) — not retrying");
      return { rateLimited: true };
    }
    if (!res.ok) {
      console.error(`[routine] fire failed (HTTP ${res.status}) — not retrying`);
    }
    return { rateLimited: false };
  } catch (err) {
    // Swallow: a failed notification must never break saving a correction or
    // approval. (Also covers the abort/timeout.)
    console.error(
      "[routine] fire error — not retrying:",
      err instanceof Error ? err.message : err,
    );
    return { rateLimited: false };
  } finally {
    clearTimeout(timeout);
  }
}
