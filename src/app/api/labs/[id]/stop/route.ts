import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { stopLab } from "@/lib/runner";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  try {
    await stopLab(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return new NextResponse(error instanceof Error ? error.message : "Failed to stop lab", { status: 400 });
  }
}
