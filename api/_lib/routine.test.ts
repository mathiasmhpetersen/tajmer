import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { fireRoutine as FireRoutine, routineText as RoutineText } from "./routine.js";

const ROUTINE_ID = "trig_test_123";
const URL = `https://api.anthropic.com/v1/claude_code/routines/${ROUTINE_ID}/fire`;
const TOKEN = "routine-secret-xyz";

// Re-import per test so the "log once per process" flag starts fresh each time.
let fireRoutine: typeof FireRoutine;
let routineText: typeof RoutineText;

function mockFetch(status: number) {
  const fn = vi.fn(
    async (_url: string, _init: RequestInit) => new Response(null, { status }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(async () => {
  process.env.TAJMER_ROUTINE_TOKEN = TOKEN;
  process.env.TAJMER_ROUTINE_ID = ROUTINE_ID;
  vi.resetModules();
  const mod = await import("./routine.js");
  fireRoutine = mod.fireRoutine;
  routineText = mod.routineText;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.TAJMER_ROUTINE_TOKEN;
  delete process.env.TAJMER_ROUTINE_ID;
});

describe("fireRoutine", () => {
  it("sends exactly one POST to the env-driven routine URL with the required headers", async () => {
    const fetchMock = mockFetch(200);

    await fireRoutine({
      event: "rettelse",
      adIds: ["ad1"],
      feedbackIds: ["fb1"],
      role: "client",
      at: "2026-12-10T12:00:00.000Z",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: `Bearer ${TOKEN}`,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    });
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      text: "rettelse, adId=ad1, feedbackId=fb1, rolle=client, tidspunkt=2026-12-10T12:00:00.000Z",
    });
  });

  it("builds the URL from TAJMER_ROUTINE_ID (no hard-coded id)", async () => {
    process.env.TAJMER_ROUTINE_ID = "trig_other_999";
    const fetchMock = mockFetch(200);

    await fireRoutine({ event: "godkendt", adIds: ["ad1"], role: "admin" });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.anthropic.com/v1/claude_code/routines/trig_other_999/fire",
    );
  });

  it("the secret token appears ONLY in the Authorization header, never in the body or result", async () => {
    const fetchMock = mockFetch(200);

    const result = await fireRoutine({
      event: "godkendt",
      adIds: ["ad1", "ad2"],
      role: "admin",
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.body as string).not.toContain(TOKEN);
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(result).toEqual({ rateLimited: false });
  });

  it("sends ONE call for a whole batch, not one per correction", async () => {
    const fetchMock = mockFetch(200);

    await fireRoutine({
      event: "rettelse",
      adIds: ["ad1", "ad2", "ad3"],
      batchId: "batch-7",
      role: "client",
      at: "2026-12-10T12:00:00.000Z",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.text).toBe(
      "rettelse, adId=ad1;ad2;ad3, feedbackId=batch-7, rolle=client, tidspunkt=2026-12-10T12:00:00.000Z",
    );
  });

  it("does NOT retry on a 429 and reports rateLimited", async () => {
    const fetchMock = mockFetch(429);

    const result = await fireRoutine({ event: "godkendt", adIds: ["ad1"], role: "admin" });

    expect(result).toEqual({ rateLimited: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does NOT retry on other error statuses", async () => {
    const fetchMock = mockFetch(500);

    const result = await fireRoutine({ event: "godkendt", adIds: ["ad1"], role: "admin" });

    expect(result).toEqual({ rateLimited: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("swallows a network error (saving must not break)", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
      throw new Error("ECONNRESET");
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fireRoutine({ event: "rettelse", adIds: ["ad1"], role: "client" });

    expect(result).toEqual({ rateLimited: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does nothing (no fetch) when the token env var is missing", async () => {
    delete process.env.TAJMER_ROUTINE_TOKEN;
    const fetchMock = mockFetch(200);

    const result = await fireRoutine({ event: "rettelse", adIds: ["ad1"], role: "client" });

    expect(result).toEqual({ rateLimited: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does nothing (no fetch) when the routine id env var is missing", async () => {
    delete process.env.TAJMER_ROUTINE_ID;
    const fetchMock = mockFetch(200);

    const result = await fireRoutine({ event: "rettelse", adIds: ["ad1"], role: "client" });

    expect(result).toEqual({ rateLimited: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs the missing config only ONCE, even across many saves", async () => {
    delete process.env.TAJMER_ROUTINE_ID;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = mockFetch(200);

    await fireRoutine({ event: "rettelse", adIds: ["ad1"], role: "client" });
    await fireRoutine({ event: "godkendt", adIds: ["ad2"], role: "admin" });
    await fireRoutine({ event: "rettelse", adIds: ["ad3"], role: "client" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("TAJMER_ROUTINE_ID");
  });
});

describe("routineText", () => {
  it("uses '-' placeholders when there are no ids", () => {
    expect(
      routineText({ event: "godkendt", adIds: [], role: "admin", at: "2026-12-10T00:00:00.000Z" }),
    ).toBe("godkendt, adId=-, feedbackId=-, rolle=admin, tidspunkt=2026-12-10T00:00:00.000Z");
  });
});
