import { notFound, redirect } from "next/navigation";
import { ChallengeActions } from "@/components/ChallengeActions";
import { HintDetails } from "@/components/HintDetails";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, getLesson, nextChallengeSlug } from "@/lib/content";
import { prisma } from "@/lib/db";

export default async function ChallengePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const challenge = getChallenge(slug);
  if (!challenge) notFound();

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const lesson = getLesson(challenge.lessonSlug);
  const activeInstance = await prisma.labInstance.findFirst({
    where: {
      userId: user.id,
      slug,
      stoppedAt: null,
      expiresAt: { gt: new Date() },
      status: "running"
    },
    orderBy: { createdAt: "desc" }
  });
  const solved = await prisma.challengeAttempt.findFirst({
    where: { userId: user.id, slug, correct: true }
  });
  const nextSlug = nextChallengeSlug(slug);

  return (
    <div className="lesson-body">
      <article className="panel">
        <div className="meta">
          <span className="pill">{lesson?.title}</span>
          <span className="pill">{challenge.proficiency}</span>
          <span className="pill">{challenge.difficulty}</span>
          <span className="pill">{challenge.estimatedMinutes} 分鐘</span>
          {solved ? <span className="pill">已完成</span> : null}
        </div>
        <h1>{challenge.title}</h1>
        <p className="muted">{challenge.objective}</p>
        <p className="stage-callout">{challenge.pathStage}</p>

        <h2>前置與工具</h2>
        <div className="meta">
          {challenge.concepts.map((concept) => (
            <span className="pill" key={concept}>{concept}</span>
          ))}
          {challenge.tools.map((tool) => (
            <span className="pill" key={tool}>{tool}</span>
          ))}
        </div>

        <h2>步驟</h2>
        <ol>
          {challenge.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        <h2>專業解題流程</h2>
        <div className="method-grid">
          {challenge.methodology.map((item) => {
            const [label, detail] = item.split(": ");
            return (
              <section className="method-card" key={item}>
                <h3>{label}</h3>
                <p>{detail ?? item}</p>
              </section>
            );
          })}
        </div>

        <h2>完成標準</h2>
        <ul>
          {challenge.successCriteria.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h2>提示</h2>
        <HintDetails slug={slug} hints={challenge.hints} />

        {solved ? (
          <>
            <h2>解後解析</h2>
            <p>{challenge.explanation}</p>
            <ul>
              {challenge.reviewAfterSolved.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {nextSlug ? (
              <p>
                <a className="primary" href={`/challenges/${nextSlug}`}>下一題</a>
              </p>
            ) : null}
          </>
        ) : null}
      </article>
      <aside>
        <ChallengeActions
          slug={slug}
          initialInstance={
            activeInstance
              ? {
                  id: activeInstance.id,
                  proxyPath: activeInstance.proxyPath,
                  expiresAt: activeInstance.expiresAt.toISOString()
                }
              : null
          }
        />
      </aside>
    </div>
  );
}
