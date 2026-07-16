import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { stopAnyLab } from "@/lib/runner";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  try {
    await stopAnyLab(id);
    return NextResponse.redirect(new URL("/admin", process.env.PUBLIC_BASE_URL ?? "http://localhost:3000"), 303);
  } catch (error) {
    return new NextResponse(error instanceof Error ? error.message : "Failed to stop lab", { status: 400 });
  }
}
