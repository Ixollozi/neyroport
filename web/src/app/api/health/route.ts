import { NextResponse } from "next/server";
import { prisma } from "@/server/db";

// Liveness only: no version, database or environment details are exposed.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
