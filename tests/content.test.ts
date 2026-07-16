import { describe, expect, it } from "vitest";
import { challenges } from "@/content/challenges";
import { lessons } from "@/content/lessons";

describe("learning content", () => {
  it("ships eighteen lessons and thirty-six challenges", () => {
    expect(lessons).toHaveLength(18);
    expect(challenges).toHaveLength(36);
  });

  it("assigns every challenge to an existing lesson", () => {
    const lessonSlugs = new Set(lessons.map((lesson) => lesson.slug));
    expect(challenges.every((challenge) => lessonSlugs.has(challenge.lessonSlug))).toBe(true);
  });

  it("uses unique slugs and valid prerequisite challenge slugs", () => {
    const challengeSlugs = new Set(challenges.map((challenge) => challenge.slug));
    expect(challengeSlugs.size).toBe(challenges.length);
    expect(
      challenges.every((challenge) => (challenge.prerequisites ?? []).every((slug) => challengeSlugs.has(slug)))
    ).toBe(true);
  });

  it("includes learning-map metadata for every challenge", () => {
    expect(
      challenges.every(
        (challenge) =>
          challenge.recommendedOrder > 0 &&
          challenge.estimatedMinutes > 0 &&
          challenge.concepts.length > 0 &&
          challenge.tools.length > 0 &&
          challenge.proficiency.length > 0 &&
          challenge.pathStage.length > 0 &&
          challenge.methodology.length === 4 &&
          challenge.successCriteria.length >= 3 &&
          challenge.reviewAfterSolved.length > 0
      )
    ).toBe(true);
  });

  it("builds a progressive path from beginner to expert", () => {
    const ordered = [...challenges].sort((a, b) => a.recommendedOrder - b.recommendedOrder);
    expect(ordered.at(0)?.proficiency).toBe("Beginner");
    expect(ordered.some((challenge) => challenge.proficiency === "Intermediate")).toBe(true);
    expect(ordered.some((challenge) => challenge.proficiency === "Advanced")).toBe(true);
    expect(ordered.at(-1)?.proficiency).toBe("Expert");
    expect(new Set(ordered.map((challenge) => challenge.pathStage)).size).toBe(4);
  });
});
