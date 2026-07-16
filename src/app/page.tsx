import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { lessons } from "@/content/lessons";
import { challenges } from "@/content/challenges";

export default async function HomePage() {
  const user = await getCurrentUser();
  const solved = user
    ? await prisma.challengeAttempt.findMany({
        where: { userId: user.id, correct: true },
        distinct: ["slug"]
      })
    : [];

  return (
    <div className="stack">
      <section className="hero">
        <div>
          <h1>從零開始練 Web CTF</h1>
          <p>
            WhiteHat Lab 提供繁體中文引導、循序題目、個人靶場與進度紀錄。所有練習都限定在授權靶場內完成。
          </p>
          <div className="meta">
            <Link className="primary" href={user ? "/map" : "/register"}>
              {user ? "繼續學習" : "建立帳號開始"}
            </Link>
            <Link href="/tracks/web-v2">V2 真實 Web 鏈</Link>
            <Link href="/challenges">查看題目</Link>
          </div>
        </div>
        <aside className="panel">
          <h2>目前進度</h2>
          <p className="muted">
            {user ? `${solved.length} / ${challenges.length} 題已完成` : "登入後會保存題目完成狀態與靶場紀錄。"}
          </p>
          <div className="meta">
            <span className="pill">{lessons.length} 課</span>
            <span className="pill">{challenges.length} 題</span>
            <span className="pill">Web + 真實攻擊鏈</span>
          </div>
        </aside>
      </section>

      <section className="warning">
        只在本站啟動的靶場或你明確取得授權的環境中練習。不要把 payload 用在公開第三方網站。
      </section>

      <section>
        <h2>學習路徑</h2>
        <div className="grid">
          {lessons.slice(0, 6).map((lesson, index) => (
            <Link className="card" href={`/learn/${lesson.slug}`} key={lesson.slug}>
              <span className="pill">Lesson {index + 1}</span>
              <h3>{lesson.title}</h3>
              <p className="muted">{lesson.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2>V2 新增</h2>
        <div className="grid">
          {lessons.filter((lesson) => lesson.track === "web-v2").slice(0, 4).map((lesson) => (
            <Link className="card" href={`/learn/${lesson.slug}`} key={lesson.slug}>
              <span className="pill">真實 Web 鏈</span>
              <h3>{lesson.title}</h3>
              <p className="muted">{lesson.summary}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
