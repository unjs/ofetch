import { describe, expect, it } from "vitest";
import { withBase } from "../src/utils.url.ts";

describe("withBase boundary", () => {
  it("does not treat a shared prefix segment as the base", () => {
    expect(withBase("/apiary", "/api")).toBe("/api/apiary");
    expect(withBase("/admin-dashboard", "/admin")).toBe(
      "/admin/admin-dashboard"
    );
    expect(withBase("/apiary", "/api/")).toBe("/api/apiary");
  });
  it("keeps inputs already under the base", () => {
    expect(withBase("/api/users", "/api")).toBe("/api/users");
    expect(withBase("/api", "/api")).toBe("/api");
    expect(withBase("/api?x=1", "/api")).toBe("/api?x=1");
    expect(withBase("/api#h", "/api")).toBe("/api#h");
  });
});
