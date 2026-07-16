import Link from "next/link";
import { lessons } from "@/content/lessons";
import { challengesForLesson } from "@/lib/content";

export default function WebV2TrackPage() {
  const v2Lessons = lessons.filter((lesson) => lesson.track === "web-v2");

  return (
    <div className="stack">
      <section className="panel">
        <h1>真實 Web 鏈</h1>
        <p className="muted">V2 新增 8 課 16 題，練習 JWT、CSRF、SSRF mock、GraphQL、API 越權、檔案處理、模板注入和攻擊鏈。</p>
        <Link className="primary" href="/map">回學習地圖</Link>
      </section>
      <div className="grid">
        {v2Lessons.map((lesson) => (
          <Link className="card" href={`/learn/${lesson.slug}`} key={lesson.slug}>
            <span className="pill">V2 Lesson {lesson.order - 10}</span>
            <h3>{lesson.title}</h3>
            <p className="muted">{lesson.summary}</p>
            <div className="meta">
              <span className="pill">{lesson.estimatedMinutes} 分鐘</span>
              <span className="pill">{challengesForLesson(lesson.slug).length} 題</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
