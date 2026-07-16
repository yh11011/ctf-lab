import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getChallenge } from "@/lib/content";
import { prisma } from "@/lib/db";

const schema = z.object({
  hintIndex: z.number().int().min(0).max(9)
});

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const challenge = getChallenge(slug);
  if (!challenge) return new NextResponse("題目不存在", { status: 404 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.hintIndex >= challenge.hints.length) {
    return new NextResponse("提示不存在", { status: 400 });
  }

  await prisma.hintView.upsert({
    where: {
      userId_slug_hintIndex: {
        userId: user.id,
        slug,
        hintIndex: parsed.data.hintIndex
      }
    },
    update: { viewedAt: new Date() },
    create: { userId: user.id, slug, hintIndex: parsed.data.hintIndex }
  });

  return NextResponse.json({ ok: true });
}
