export type Lesson = {
  slug: string;
  track: "web-foundations" | "web-v2";
  order: number;
  title: string;
  focus: string;
  duration: string;
  estimatedMinutes: number;
  summary: string;
  goals: string[];
  guide: string[];
  concepts: string[];
  prerequisites?: string[];
};

export type Challenge = {
  slug: string;
  lessonSlug: string;
  track: "web-foundations" | "web-v2";
  recommendedOrder: number;
  title: string;
  difficulty: "Warmup" | "Easy" | "Medium";
  proficiency: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  pathStage: string;
  estimatedMinutes: number;
  concepts: string[];
  prerequisites?: string[];
  tools: string[];
  objective: string;
  steps: string[];
  methodology: string[];
  successCriteria: string[];
  hints: string[];
  explanation: string;
  reviewAfterSolved: string[];
};
