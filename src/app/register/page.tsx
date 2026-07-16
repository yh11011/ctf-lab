import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <div className="panel">
      <h1>建立帳號</h1>
      <AuthForm mode="register" />
      <p className="muted">
        已經有帳號？ <Link href="/login">登入</Link>
      </p>
    </div>
  );
}
