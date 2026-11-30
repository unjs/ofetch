import { afterEach, describe, expect, it, vi } from "vitest";
import { $fetch } from "../src/index.ts";

describe("falsy request bodies", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends falsy JSON bodies with a JSON content type", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response("ok"));

    await $fetch("https://example.invalid", { method: "POST", body: 0 });
    await $fetch("https://example.invalid", { method: "POST", body: false });

    for (const [index, expected] of (["0", "false"] as const).entries()) {
      const init = fetch.mock.calls[index][1] as RequestInit;
      const headers = new Headers(init.headers);
      expect(headers.get("content-type")).toBe("application/json");
      expect(init.body).toBe(expected);
    }
  });

  it("keeps undefined as no body", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response("ok"));

    await $fetch("https://example.invalid", { method: "POST" });

    const init = fetch.mock.calls[0][1] as RequestInit;
    expect(init.body).toBeUndefined();
    expect(new Headers(init.headers).get("content-type")).toBeNull();
  });
});
