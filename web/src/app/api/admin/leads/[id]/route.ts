import { NextResponse } from "next/server";
import { LeadStatus } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { writeAudit } from "@/server/audit/log";

const schema = z.object({
  status: z.nativeEnum(LeadStatus).optional(),
  note: z.string().max(4000).optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const lead = await prisma.lead.update({
    where: { id },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
    },
  });

  await writeAudit({
    action: "lead.update",
    entity: "lead",
    entityId: lead.id,
    adminId: auth.adminId,
    meta: parsed.data,
  });

  return NextResponse.json({ ok: true, lead });
}
