import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { cookieOptions, SESSION_COOKIE, sessionExpiresAt } from "@/lib/auth";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { makeSessionId, verifyPassword } from "@/lib/security";

const schema = z.object({
  username: z.string().min(3).max(32),
  password: z.string().min(8).max(128)
});

export async function POST(request: Request) {
  const limited = checkRateLimit(rateLimitKey(request, "login"), 10, 10 * 60 * 1000);
  if (!limited.allowed) {
    return new NextResponse("嘗試次數過多，請稍後再試", {
      status: 429,
      headers: { "retry-after": String(limited.retryAfterSeconds ?? 60) }
    });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse("登入資料格式不正確", { status: 400 });

  const user = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (!user || !(await verifyPassword(user.passwordHash, parsed.data.password))) {
    return new NextResponse("帳號或密碼錯誤", { status: 401 });
  }

  const expiresAt = sessionExpiresAt();
  const session = await prisma.session.create({
    data: { id: makeSessionId(), userId: user.id, expiresAt }
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, session.id, cookieOptions(expiresAt));
  return response;
}
