import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { startLab } from "@/lib/runner";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  try {
    const instance = await startLab(user.id, slug);
    return NextResponse.json({
      instance: {
        id: instance.id,
        proxyPath: instance.proxyPath,
        expiresAt: instance.expiresAt.toISOString()
      }
    });
  } catch (error) {
    return new NextResponse(error instanceof Error ? error.message : "Failed to start lab", { status: 400 });
  }
}
