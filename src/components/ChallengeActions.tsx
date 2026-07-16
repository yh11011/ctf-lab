"use client";

import { useState } from "react";

type Props = {
  slug: string;
  initialInstance?: { id: string; proxyPath: string; expiresAt: string } | null;
};

export function ChallengeActions({ slug, initialInstance }: Props) {
  const [instance, setInstance] = useState(initialInstance);
  const [flag, setFlag] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/challenges/${slug}/start`, { method: "POST" });
    setBusy(false);
    if (!response.ok) {
      setMessage(await response.text());
      return;
    }
    const body = await response.json();
    setInstance(body.instance);
  }

  async function stop() {
    if (!instance) return;
    setBusy(true);
    await fetch(`/api/labs/${instance.id}/stop`, { method: "POST" });
    setBusy(false);
    setInstance(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/challenges/${slug}/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ flag })
    });
    setBusy(false);
    const text = await response.text();
    setMessage(text);
  }

  return (
    <section className="challenge-panel">
      <div className="lab-controls">
        {instance ? (
          <>
            <a className="primary" href={instance.proxyPath} target="_blank" rel="noreferrer">
              開啟靶場
            </a>
            <button onClick={stop} disabled={busy}>
              停止
            </button>
            <span>到期：{new Date(instance.expiresAt).toLocaleTimeString()}</span>
          </>
        ) : (
          <button className="primary" onClick={start} disabled={busy}>
            {busy ? "啟動中..." : "啟動個人靶場"}
          </button>
        )}
      </div>
      <form className="flag-form" onSubmit={submit}>
        <input value={flag} onChange={(event) => setFlag(event.target.value)} placeholder="WHITEHAT{...}" />
        <button type="submit" disabled={busy}>
          提交 Flag
        </button>
      </form>
      {message ? <p className="notice">{message}</p> : null}
    </section>
  );
}
