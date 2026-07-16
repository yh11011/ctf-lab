import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { challenges } from "@/content/challenges";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const solved = await prisma.challengeAttempt.findMany({
    where: { userId: user.id, correct: true },
    distinct: ["slug"],
    orderBy: { submittedAt: "desc" }
  });
  const running = await prisma.labInstance.findMany({
    where: { userId: user.id, stoppedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" }
  });

  return (
    <div className="stack">
      <section className="panel">
        <h1>{user.username}</h1>
        <p className="muted">
          已完成 {solved.length} / {challenges.length} 題。
        </p>
      </section>
      <section>
        <h2>執行中的靶場</h2>
        <div className="grid">
          {running.length ? (
            running.map((instance) => (
              <Link className="card" href={instance.proxyPath} key={instance.id} target="_blank">
                <h3>{instance.slug}</h3>
                <p className="muted">到期：{instance.expiresAt.toLocaleString()}</p>
              </Link>
            ))
          ) : (
            <p className="muted">目前沒有執行中的靶場。</p>
          )}
        </div>
      </section>
      <section>
        <h2>完成紀錄</h2>
        <div className="grid">
          {solved.map((attempt) => (
            <Link className="card" href={`/challenges/${attempt.slug}`} key={attempt.id}>
              <h3>{attempt.slug}</h3>
              <p className="muted">{attempt.submittedAt.toLocaleString()}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
