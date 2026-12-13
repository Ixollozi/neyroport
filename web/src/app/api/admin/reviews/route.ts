import { NextResponse } from "next/server";
import { ReviewKind } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { writeAudit } from "@/server/audit/log";
import { revalidatePublicContent } from "@/server/db/resilient-cache";

const schema = z.object({
  kind: z.nativeEnum(ReviewKind),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  photoKey: z.string().max(40).optional().default(""),
  nameRu: z.string().min(1).max(120),
  nameUz: z.string().min(1).max(120),
  roleRu: z.string().max(400).optional().default(""),
  roleUz: z.string().max(400).optional().default(""),
  topicRu: z.string().max(200).optional().default(""),
  topicUz: z.string().max(200).optional().default(""),
  textRu: z.string().min(1).max(2000),
  textUz: z.string().min(1).max(2000),
  published: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const kind = new URL(req.url).searchParams.get("kind");
  const items = await prisma.review.findMany({
    where:
      kind === "doctor" || kind === "client" ? { kind } : undefined,
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }],
  });
  return NextResponse.json({ ok: true, items });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const item = await prisma.review.create({ data: parsed.data });
  await writeAudit({
    action: "review.create",
    entity: "review",
    entityId: item.id,
    adminId: auth.adminId,
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true, item });
}
