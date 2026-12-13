import { prisma } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";

export async function writeAudit(params: {
  action: string;
  entity: string;
  entityId?: string;
  adminId?: string;
  meta?: Prisma.InputJsonValue;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        adminId: params.adminId,
        meta: params.meta,
      },
    });
  } catch {
    // never fail the main mutation on audit write
  }
}
