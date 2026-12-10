import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const TOKEN = "routine-secret-xyz";

// A client session is authenticated.
vi.mock("../../_lib/auth.js", () => ({
  guard: () => ({ role: "client" }),
}));

// Stub KV so the handler runs without Redis; capture the created batch.
const createBatchCorrection = vi.fn(async (input: { items: { adId: string }[] }) => ({
  batchId: "batch-7",
  createdAt: "2026-12-10T12:00:00.000Z",
  role: "client",
  artistSlug: "artist-1",
  field: "headline",
  method: "replace",
  text: "Ny overskrift",
  adIds: input.items.map((i) => i.adId),
  creativeIds: input.items.map(() => null),
}));
vi.mock("../../_lib/kv.js", () => ({
  createBatchCorrection,
  KVError: class KVError extends Error {},
}));

const handler = (await import("./batch.js")).default;

function mockReq(body: unknown): VercelRequest {
  return { method: "POST", headers: {}, body } as unknown as VercelRequest;
}

function mockRes() {
  const out: { status?: number; body?: unknown; headers: Record<string, string> } = {
    headers: {},
  };
  const res = {
    setHeader(k: string, v: string) {
      out.headers[k] = v;
    },
    status(code: number) {
      out.status = code;
      return res;
    },
    json(body: unknown) {
      out.body = body;
      return res;
    },
  };
  return { res: res as unknown as VercelResponse, out };
}

beforeEach(() => {
  process.env.TAJMER_ROUTINE_TOKEN = TOKEN;
  process.env.TAJMER_ROUTINE_ID = "trig_test_123";
  createBatchCorrection.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.TAJMER_ROUTINE_TOKEN;
  delete process.env.TAJMER_ROUTINE_ID;
});

describe("POST /api/preview/feedback/batch — routine firing", () => {
  it("fires exactly ONE routine call for a 3-ad batch and leaks no token to the client", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { res, out } = mockRes();
    await handler(
      mockReq({
        artistSlug: "artist-1",
        field: "headline",
        method: "replace",
        text: "Ny overskrift",
        items: [{ adId: "ad1" }, { adId: "ad2" }, { adId: "ad3" }],
      }),
      res,
    );

    expect(out.status).toBe(200);
    // One correction batch → one outbound notification, not one per ad.
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // The secret never reaches the browser: not in the JSON response…
    expect(JSON.stringify(out.body)).not.toContain(TOKEN);
    // …and the response carries only the routine status, no credential.
    expect(out.body).toMatchObject({ ok: true, batchId: "batch-7", routine: { rateLimited: false } });

    // The token only ever travels in the Authorization header.
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(init.body as string).not.toContain(TOKEN);
  });

  it("reports rateLimited to the client on a 429 (no retry)", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);

    const { res, out } = mockRes();
    await handler(
      mockReq({
        artistSlug: "artist-1",
        field: "headline",
        method: "replace",
        text: "Ny overskrift",
        items: [{ adId: "ad1" }, { adId: "ad2" }],
      }),
      res,
    );

    expect(out.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(out.body).toMatchObject({ routine: { rateLimited: true } });
  });
});
