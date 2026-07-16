import { describe, expect, it } from "vitest";
import { challenges } from "@/content/challenges";

function nextUnsolved(solved: Set<string>) {
  return [...challenges].sort((a, b) => a.recommendedOrder - b.recommendedOrder).find((challenge) => !solved.has(challenge.slug));
}

describe("map ordering", () => {
  it("recommends the first challenge for a new learner", () => {
    expect(nextUnsolved(new Set())?.slug).toBe("welcome-flag");
  });

  it("recommends the next challenge after progress", () => {
    expect(nextUnsolved(new Set(["welcome-flag"]))?.slug).toBe("robots-map");
  });

  it("places V2 after foundations", () => {
    const jwt = challenges.find((challenge) => challenge.slug === "jwt-claim-tamper");
    const capstone = challenges.find((challenge) => challenge.slug === "capstone-chain");
    expect(jwt?.recommendedOrder).toBeGreaterThan(capstone?.recommendedOrder ?? 0);
  });
});
