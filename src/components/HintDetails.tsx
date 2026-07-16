"use client";

type Props = {
  slug: string;
  hints: string[];
};

export function HintDetails({ slug, hints }: Props) {
  async function record(index: number, open: boolean) {
    if (!open) return;
    await fetch(`/api/challenges/${slug}/hint`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hintIndex: index })
    }).catch(() => undefined);
  }

  return (
    <>
      {hints.map((hint, index) => (
        <details key={hint} onToggle={(event) => record(index, event.currentTarget.open)}>
          <summary>提示 {index + 1}</summary>
          <p>{hint}</p>
        </details>
      ))}
    </>
  );
}
