import { NextResponse } from "next/server";
import { ReviewKind } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { writeAudit } from "@/server/audit/log";
import { revalidatePublicContent } from "@/server/db/resilient-cache";

const schema = z.object({
  kind: z.nativeEnum(ReviewKind).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  photoKey: z.string().max(40).optional(),
  nameRu: z.string().min(1).max(120).optional(),
  nameUz: z.string().min(1).max(120).optional(),
  roleRu: z.string().max(400).optional(),
  roleUz: z.string().max(400).optional(),
  topicRu: z.string().max(200).optional(),
  topicUz: z.string().max(200).optional(),
  textRu: z.string().min(1).max(2000).optional(),
  textUz: z.string().min(1).max(2000).optional(),
  published: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const item = await prisma.review.update({ where: { id }, data: parsed.data });
  await writeAudit({
    action: "review.update",
    entity: "review",
    entityId: id,
    adminId: auth.adminId,
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true, item });
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  await prisma.review.delete({ where: { id } });
  await writeAudit({
    action: "review.delete",
    entity: "review",
    entityId: id,
    adminId: auth.adminId,
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
