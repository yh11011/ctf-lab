import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <div className="panel">
      <h1>登入</h1>
      <AuthForm mode="login" />
      <p className="muted">
        還沒有帳號？ <Link href="/register">建立帳號</Link>
      </p>
    </div>
  );
}
