"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  mode: "login" | "register";
};

export function AuthForm({ mode }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password")
      })
    });
    setLoading(false);
    if (!response.ok) {
      setError(await response.text());
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>
        使用者名稱
        <input name="username" autoComplete="username" minLength={3} required />
      </label>
      <label>
        密碼
        <input
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={8}
          required
        />
      </label>
      {error ? <p className="error">{error}</p> : null}
      <button className="primary" disabled={loading} type="submit">
        {loading ? "處理中..." : mode === "login" ? "登入" : "建立帳號"}
      </button>
    </form>
  );
}
