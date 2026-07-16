import { challenges } from "@/content/challenges";
import { lessons } from "@/content/lessons";
import { prisma } from "@/lib/db";

export type MapNode = {
  slug: string;
  title: string;
  lessonSlug: string;
  lessonTitle: string;
  track: string;
  order: number;
  difficulty: string;
  proficiency: string;
  pathStage: string;
  estimatedMinutes: number;
  concepts: string[];
  prerequisites: string[];
  status: "done" | "ready" | "upcoming";
  isRecommended: boolean;
};

export async function getLearningMap(userId: string) {
  const solved = await prisma.challengeAttempt.findMany({
    where: { userId, correct: true },
    distinct: ["slug"]
  });
  const solvedSlugs = new Set(solved.map((attempt) => attempt.slug));
  const ordered = [...challenges].sort((a, b) => a.recommendedOrder - b.recommendedOrder);
  const next = ordered.find((challenge) => !solvedSlugs.has(challenge.slug));

  const nodes: MapNode[] = ordered.map((challenge) => {
    const lesson = lessons.find((item) => item.slug === challenge.lessonSlug);
    const prereqs = challenge.prerequisites ?? [];
    const prerequisitesDone = prereqs.every((slug) => solvedSlugs.has(slug) || lessons.some((lessonItem) => lessonItem.slug === slug));
    const done = solvedSlugs.has(challenge.slug);
    return {
      slug: challenge.slug,
      title: challenge.title,
      lessonSlug: challenge.lessonSlug,
      lessonTitle: lesson?.title ?? challenge.lessonSlug,
      track: challenge.track,
      order: challenge.recommendedOrder,
      difficulty: challenge.difficulty,
      proficiency: challenge.proficiency,
      pathStage: challenge.pathStage,
      estimatedMinutes: challenge.estimatedMinutes,
      concepts: challenge.concepts,
      prerequisites: prereqs,
      status: done ? "done" : prerequisitesDone ? "ready" : "upcoming",
      isRecommended: next?.slug === challenge.slug
    };
  });

  return {
    total: nodes.length,
    solved: solvedSlugs.size,
    next: next ? nodes.find((node) => node.slug === next.slug) ?? null : null,
    tracks: [
      {
        slug: "web-foundations",
        title: "Web Foundations",
        nodes: nodes.filter((node) => node.track === "web-foundations")
      },
      {
        slug: "web-v2",
        title: "真實 Web 鏈",
        nodes: nodes.filter((node) => node.track === "web-v2")
      }
    ]
  };
}
