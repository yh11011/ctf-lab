import Link from "next/link";
import { notFound } from "next/navigation";
import { challengesForLesson, getLesson, nextLessonSlug } from "@/lib/content";

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const lessonChallenges = challengesForLesson(lesson.slug);
  const next = nextLessonSlug(lesson.slug);

  return (
    <div className="lesson-body">
      <article className="panel">
        <div className="meta">
          <span className="pill">{lesson.duration}</span>
          <span className="pill">{lesson.focus}</span>
        </div>
        <h1>{lesson.title}</h1>
        <p className="muted">{lesson.summary}</p>

        <h2>你會學到</h2>
        <ul>
          {lesson.goals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>

        <h2>引導</h2>
        <ol>
          {lesson.guide.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>

        {next ? (
          <Link className="primary" href={`/learn/${next}`}>
            下一課
          </Link>
        ) : null}
      </article>

      <aside className="stack">
        <div className="panel">
          <h2>本課題目</h2>
          <div className="stack">
            {lessonChallenges.map((challenge) => (
              <Link className="card" href={`/challenges/${challenge.slug}`} key={challenge.slug}>
                <h3>{challenge.title}</h3>
                <p className="muted">{challenge.objective}</p>
                <span className="pill">{challenge.difficulty}</span>
              </Link>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
