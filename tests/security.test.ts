import { describe, expect, it } from "vitest";
import { hashFlag, verifyFlag } from "@/lib/security";

describe("flag verification", () => {
  it("accepts only the matching flag", () => {
    const hash = hashFlag("WHITEHAT{abc}");
    expect(verifyFlag("WHITEHAT{abc}", hash)).toBe(true);
    expect(verifyFlag("WHITEHAT{nope}", hash)).toBe(false);
  });
});
