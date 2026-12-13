import { NextResponse } from "next/server";
import { LeadStatus } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { writeAudit } from "@/server/audit/log";

const schema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  status: z.nativeEnum(LeadStatus),
});

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const result = await prisma.lead.updateMany({
    where: { id: { in: parsed.data.ids } },
    data: { status: parsed.data.status },
  });

  await writeAudit({
    action: "lead.bulk_update",
    entity: "lead",
    adminId: auth.adminId,
    meta: {
      status: parsed.data.status,
      count: result.count,
      ids: parsed.data.ids,
    },
  });

  return NextResponse.json({ ok: true, updated: result.count });
}
