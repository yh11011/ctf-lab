import { lessons } from "@/content/lessons";
import { challenges } from "@/content/challenges";

export function getLesson(slug: string) {
  return lessons.find((lesson) => lesson.slug === slug);
}

export function getChallenge(slug: string) {
  return challenges.find((challenge) => challenge.slug === slug);
}

export function challengesForLesson(lessonSlug: string) {
  return challenges
    .filter((challenge) => challenge.lessonSlug === lessonSlug)
    .sort((a, b) => a.recommendedOrder - b.recommendedOrder);
}

export function nextLessonSlug(slug: string) {
  const index = lessons.findIndex((lesson) => lesson.slug === slug);
  return lessons[index + 1]?.slug ?? null;
}

export function nextChallengeSlug(slug: string) {
  const ordered = [...challenges].sort((a, b) => a.recommendedOrder - b.recommendedOrder);
  const index = ordered.findIndex((challenge) => challenge.slug === slug);
  return ordered[index + 1]?.slug ?? null;
}
