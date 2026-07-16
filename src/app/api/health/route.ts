import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { productionReadinessIssues, runnerToken, runnerUrl } from "@/lib/env";

export async function GET() {
  const checks: Record<string, unknown> = {};
  let ok = true;

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch (error) {
    ok = false;
    checks.database = error instanceof Error ? error.message : "failed";
  }

  try {
    const response = await fetch(`${runnerUrl()}/health`, {
      headers: { authorization: `Bearer ${runnerToken()}` },
      cache: "no-store"
    });
    checks.runner = response.ok ? await response.json() : await response.text();
    if (!response.ok) ok = false;
  } catch (error) {
    ok = false;
    checks.runner = error instanceof Error ? error.message : "failed";
  }

  const configIssues = productionReadinessIssues();
  checks.configuration = configIssues.length ? configIssues : "ok";
  if (process.env.NODE_ENV === "production" && configIssues.length) ok = false;

  return NextResponse.json(
    {
      ok,
      checks,
      timestamp: new Date().toISOString()
    },
    { status: ok ? 200 : 503 }
  );
}
