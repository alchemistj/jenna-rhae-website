import { describe, expect, it } from "vitest";
import { lockState } from "../src/lib/heading";

describe("lockState", () => {
  it("keeps a two-letter state code with its city", () => {
    expect(lockState("Lee's Summit, MO")).toBe("Lee's Summit,\u00A0MO");
  });

  it("leaves a line that does not end in a state code unchanged", () => {
    expect(lockState("Online — Nationwide")).toBe("Online — Nationwide");
  });
});
