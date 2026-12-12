import { describe, expect, it } from "vitest";
import { APP_NAME, APP_TAGLINE } from "../src/core/constants";

describe("M1 scaffold smoke test", () => {
  it("exposes the TraceDrop brand constants", () => {
    expect(APP_NAME).toBe("TraceDrop");
    expect(APP_TAGLINE).toContain("100% offline");
  });
});
