import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth";

export async function POST() {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (sessionId) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
  }
  const response = NextResponse.redirect(new URL("/", process.env.PUBLIC_BASE_URL ?? "http://localhost:3000"), 303);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
