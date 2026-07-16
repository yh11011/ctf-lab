import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getLearningMap } from "@/lib/map";

export async function GET() {
  const user = await requireUser();
  return NextResponse.json(await getLearningMap(user.id));
}
