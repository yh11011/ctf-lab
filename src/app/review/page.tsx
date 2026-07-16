import Link from "next/link";
import { redirect } from "next/navigation";
import { challenges } from "@/content/challenges";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function ReviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const solved = await prisma.challengeAttempt.findMany({
    where: { userId: user.id, correct: true },
    distinct: ["slug"]
  });
  const solvedSlugs = new Set(solved.map((attempt) => attempt.slug));
  const solvedChallenges = challenges.filter((challenge) => solvedSlugs.has(challenge.slug));
  const concepts = new Map<string, number>();
  for (const challenge of solvedChallenges) {
    for (const concept of challenge.concepts) {
      concepts.set(concept, (concepts.get(concept) ?? 0) + 1);
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h1>學習回顧</h1>
        <p className="muted">這裡整理你已完成題目的觀念覆蓋。完成更多題目後，回顧會更有參考價值。</p>
        <Link className="primary" href="/map">回學習地圖</Link>
      </section>
      <section>
        <h2>已練習觀念</h2>
        <div className="meta">
          {[...concepts.entries()].sort((a, b) => b[1] - a[1]).map(([concept, count]) => (
            <span className="pill" key={concept}>{concept} x {count}</span>
          ))}
        </div>
      </section>
      <section>
        <h2>解後回顧</h2>
        <div className="grid">
          {solvedChallenges.map((challenge) => (
            <Link className="card" href={`/challenges/${challenge.slug}`} key={challenge.slug}>
              <h3>{challenge.title}</h3>
              <ul>
                {challenge.reviewAfterSolved.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
