import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

export async function Nav() {
  const user = await getCurrentUser();

  return (
    <header className="topbar">
      <Link className="brand" href="/">
        WhiteHat Lab
      </Link>
      <nav>
        <Link href="/map">地圖</Link>
        <Link href="/learn">課程</Link>
        <Link href="/challenges">題目</Link>
        {user ? (
          <>
            {user.role === "admin" ? <Link href="/admin">管理</Link> : null}
            <Link href="/profile">{user.username}</Link>
            <form action="/api/auth/logout" method="post">
              <button type="submit">登出</button>
            </form>
          </>
        ) : (
          <>
            <Link href="/login">登入</Link>
            <Link className="primary-link" href="/register">
              註冊
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
