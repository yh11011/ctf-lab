import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function AdminPage() {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) redirect("/");

  const [users, runningLabs, attempts] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
        _count: { select: { attempts: true, instances: true } }
      }
    }),
    prisma.labInstance.findMany({
      where: { stoppedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: true }
    }),
    prisma.challengeAttempt.findMany({
      orderBy: { submittedAt: "desc" },
      take: 50,
      include: { user: true }
    })
  ]);

  return (
    <div className="stack">
      <section className="panel">
        <h1>管理後台</h1>
        <p className="muted">查看使用者、執行中的靶場與最近提交。正式公開前請確認只有可信帳號是 admin。</p>
      </section>

      <section>
        <h2>執行中的靶場</h2>
        <div className="grid">
          {runningLabs.map((lab) => (
            <div className="card" key={lab.id}>
              <h3>{lab.slug}</h3>
              <p className="muted">{lab.user.username} / 到期 {lab.expiresAt.toLocaleString()}</p>
              <form action={`/api/admin/labs/${lab.id}/stop`} method="post">
                <button type="submit">停止靶場</button>
              </form>
            </div>
          ))}
          {runningLabs.length === 0 ? <p className="muted">目前沒有執行中的靶場。</p> : null}
        </div>
      </section>

      <section>
        <h2>使用者</h2>
        <div className="grid">
          {users.map((user) => (
            <div className="card" key={user.id}>
              <h3>{user.username}</h3>
              <div className="meta">
                <span className="pill">{user.role}</span>
                <span className="pill">{user._count.attempts} attempts</span>
                <span className="pill">{user._count.instances} labs</span>
              </div>
              <p className="muted">{user.createdAt.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>最近提交</h2>
        <div className="grid">
          {attempts.map((attempt) => (
            <div className="card" key={attempt.id}>
              <h3>{attempt.slug}</h3>
              <p className={attempt.correct ? "notice" : "error"}>{attempt.correct ? "correct" : "wrong"}</p>
              <p className="muted">{attempt.user.username} / {attempt.submittedAt.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
