import { describe, expect, it } from "vitest";
import { createFetch } from "../src/base.ts";
import { createDedupe } from "../src/dedupe.ts";

function mockFetch(delay = 10) {
  let calls = 0;
  const impl = async (input: RequestInfo | URL) => {
    calls += 1;
    const n = calls;
    await new Promise((resolve) => setTimeout(resolve, delay));
    return new Response(JSON.stringify({ n, url: String(input) }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return {
    fetch: impl as unknown as typeof globalThis.fetch,
    get calls() {
      return calls;
    },
  };
}

describe("createDedupe", () => {
  it("coalesces concurrent identical GET requests", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }));

    const [a, b] = await Promise.all([
      $fetch<{ n: number }>("/api/users"),
      $fetch<{ n: number }>("/api/users"),
    ]);

    expect(mock.calls).toBe(1);
    expect(a).toEqual(b);
    expect(a.n).toBe(1);
  });

  it("does not cache across sequential requests", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }));

    await $fetch("/api/users");
    await $fetch("/api/users");

    expect(mock.calls).toBe(2);
  });

  it("keeps different URLs separate", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }));

    await Promise.all([$fetch("/a"), $fetch("/b")]);

    expect(mock.calls).toBe(2);
  });

  it("does not coalesce payload methods", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }));

    await Promise.all([
      $fetch("/api", { method: "POST", body: { x: 1 } }),
      $fetch("/api", { method: "POST", body: { x: 1 } }),
    ]);

    expect(mock.calls).toBe(2);
  });

  it("separates requests with different headers", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }));

    await Promise.all([
      $fetch("/api", { headers: { authorization: "a" } }),
      $fetch("/api", { headers: { authorization: "b" } }),
    ]);

    expect(mock.calls).toBe(2);
  });

  it("separates requests with different query params", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }));

    await Promise.all([
      $fetch("/api", { query: { page: 1 } }),
      $fetch("/api", { query: { page: 2 } }),
    ]);

    expect(mock.calls).toBe(2);
  });

  it("clears the in-flight entry after a failure", async () => {
    let calls = 0;
    const fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("nope", { status: 400 });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof globalThis.fetch;

    const $fetch = createDedupe(createFetch({ fetch }));

    await expect($fetch("/api")).rejects.toThrow();
    const second = await $fetch<{ ok: boolean }>("/api");

    expect(calls).toBe(2);
    expect(second.ok).toBe(true);
  });

  it("honours a custom method list", async () => {
    const mock = mockFetch();
    const $fetch = createDedupe(createFetch({ fetch: mock.fetch }), {
      methods: ["POST"],
    });

    await Promise.all([
      $fetch("/api", { method: "POST", body: { x: 1 } }),
      $fetch("/api", { method: "POST", body: { x: 1 } }),
    ]);

    expect(mock.calls).toBe(1);
  });
});
