import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { cookieOptions, SESSION_COOKIE, sessionExpiresAt } from "@/lib/auth";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { hashPassword, makeSessionId } from "@/lib/security";

const schema = z.object({
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  password: z.string().min(8).max(128)
});

export async function POST(request: Request) {
  const limited = checkRateLimit(rateLimitKey(request, "register"), 20, 60 * 60 * 1000);
  if (!limited.allowed) {
    return new NextResponse("註冊嘗試次數過多，請稍後再試", {
      status: 429,
      headers: { "retry-after": String(limited.retryAfterSeconds ?? 60) }
    });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse("使用者名稱或密碼格式不正確", { status: 400 });

  const exists = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (exists) return new NextResponse("使用者名稱已存在", { status: 409 });

  const userCount = await prisma.user.count();
  const user = await prisma.user.create({
    data: {
      username: parsed.data.username,
      passwordHash: await hashPassword(parsed.data.password),
      role: userCount === 0 ? "admin" : "learner"
    }
  });
  const expiresAt = sessionExpiresAt();
  const session = await prisma.session.create({
    data: { id: makeSessionId(), userId: user.id, expiresAt }
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, session.id, cookieOptions(expiresAt));
  return response;
}
