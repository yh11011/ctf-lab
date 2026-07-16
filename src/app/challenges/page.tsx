import Link from "next/link";
import { challenges } from "@/content/challenges";
import { lessons } from "@/content/lessons";

export default function ChallengesPage() {
  return (
    <div className="stack">
      <div>
        <h1>題目</h1>
        <p className="muted">每題都有個人靶場、提示與解後解析。先讀題，再啟動靶場。</p>
      </div>
      {lessons.map((lesson) => (
        <section key={lesson.slug}>
          <h2>{lesson.title}</h2>
          <div className="grid">
            {challenges
              .filter((challenge) => challenge.lessonSlug === lesson.slug)
              .map((challenge) => (
                <Link className="card" href={`/challenges/${challenge.slug}`} key={challenge.slug}>
                  <h3>{challenge.title}</h3>
                  <p className="muted">{challenge.objective}</p>
                  <span className="pill">{challenge.difficulty}</span>
                </Link>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
