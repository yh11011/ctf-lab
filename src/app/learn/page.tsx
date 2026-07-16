import Link from "next/link";
import { lessons } from "@/content/lessons";
import { challengesForLesson } from "@/lib/content";

export default function LearnPage() {
  return (
    <div className="stack">
      <div>
        <h1>課程</h1>
        <p className="muted">依序完成 10 課，從觀察、HTTP、Cookie 到 SQLi、XSS、IDOR 和綜合題。</p>
      </div>
      <div className="grid">
        {lessons.map((lesson, index) => (
          <Link className="card" href={`/learn/${lesson.slug}`} key={lesson.slug}>
            <span className="pill">Lesson {index + 1}</span>
            <h3>{lesson.title}</h3>
            <p className="muted">{lesson.focus}</p>
            <div className="meta">
              <span className="pill">{lesson.duration}</span>
              <span className="pill">{challengesForLesson(lesson.slug).length} 題</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
