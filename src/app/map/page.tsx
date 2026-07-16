import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getLearningMap } from "@/lib/map";

export default async function MapPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const map = await getLearningMap(user.id);
  const percent = Math.round((map.solved / map.total) * 100);

  return (
    <div className="stack">
      <section className="panel">
        <div className="meta">
          <span className="pill">{map.solved} / {map.total} 題完成</span>
          <span className="pill">{percent}%</span>
        </div>
        <h1>學習地圖</h1>
        <p className="muted">依建議順序練習，但不強制鎖題。你可以自由跳題，地圖會持續標出下一個建議目標。</p>
        <div className="path-legend">
          <span>Beginner：觀察與請求控制</span>
          <span>Intermediate：核心漏洞利用</span>
          <span>Advanced：API 與身份安全</span>
          <span>Expert：攻擊鏈與防護推理</span>
        </div>
        {map.next ? (
          <Link className="primary" href={`/challenges/${map.next.slug}`}>
            下一個建議：{map.next.title}
          </Link>
        ) : (
          <Link className="primary" href="/review">查看回顧</Link>
        )}
      </section>

      {map.tracks.map((track) => (
        <section key={track.slug}>
          <div className="section-heading">
            <h2>{track.title}</h2>
            {track.slug === "web-v2" ? <Link href="/tracks/web-v2">查看 V2 課程</Link> : null}
          </div>
          <div className="map-grid">
            {track.nodes.map((node) => (
              <Link className={`map-node ${node.status} ${node.isRecommended ? "recommended" : ""}`} href={`/challenges/${node.slug}`} key={node.slug}>
                <span className="pill">#{node.order}</span>
                <h3>{node.title}</h3>
                <p className="muted">{node.lessonTitle}</p>
                <p className="muted">{node.pathStage}</p>
                <div className="meta">
                  <span className="pill">{node.proficiency}</span>
                  <span className="pill">{node.status === "done" ? "已完成" : node.isRecommended ? "建議下一題" : "可練習"}</span>
                  <span className="pill">{node.estimatedMinutes} 分鐘</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
