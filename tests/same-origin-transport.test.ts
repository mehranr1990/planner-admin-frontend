import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/api/config", () => ({ API_ORIGIN: "" }));
import { operationFor } from "@/api/contracts";
import { submitOperation } from "@/api/request";

afterEach(() => vi.unstubAllGlobals());

describe("production same-origin transport", () => {
  it("resolves generated GET requests against the browser origin and preserves query parameters", async () => {
    const requests: Request[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (request: Request) => {
        requests.push(request);
        return new Response(JSON.stringify({ items: [], nextCursor: null }), {
          headers: { "content-type": "application/json" },
        });
      }),
    );
    await submitOperation(operationFor("GET", "configuration/definitions"), {
      query: { limit: 2 },
    });
    expect(requests[0].url).toBe(
      window.location.origin +
        "/api/v1/admin/configuration/definitions?limit=2",
    );
    expect(requests[0].credentials).toBe("include");
  });

  it("preserves POST bodies and idempotency headers with the deployed empty origin", async () => {
    const body = {
      name: "[QA] Same-origin queue",
      slaMinutes: 120,
      reason: "[QA] Regression",
    };
    const requests: Request[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (request: Request) => {
        requests.push(request);
        return new Response(
          JSON.stringify({
            id: "00000000-0000-4000-8000-000000000001",
            name: body.name,
            slaMinutes: body.slaMinutes,
            active: true,
            revision: 1,
          }),
          { headers: { "content-type": "application/json" } },
        );
      }),
    );
    await submitOperation(
      operationFor("POST", "support/queues"),
      { body },
      { idempotencyKey: "same-origin-intent" },
    );
    expect(requests[0].url).toBe(
      window.location.origin + "/api/v1/admin/support/queues",
    );
    expect(requests[0].method).toBe("POST");
    expect(requests[0].headers.get("idempotency-key")).toBe(
      "same-origin-intent",
    );
    expect(await requests[0].json()).toEqual(body);
  });
});
