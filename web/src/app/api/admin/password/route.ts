import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { adminPasswordSchema } from "@/server/auth/password-policy";
import { passwordFingerprint } from "@/server/auth/session-state";
import { getAdminSession } from "@/server/auth/session";
import { writeAudit } from "@/server/audit/log";
import { readJsonBody } from "@/server/security/request";

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: adminPasswordSchema,
});

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(req, 4 * 1024);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const admin = await prisma.adminUser.findUnique({ where: { id: auth.adminId } });
  if (!admin) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const ok = await verifyPassword(parsed.data.currentPassword, admin.passwordHash);
  if (!ok) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash },
  });

  // Every other session was bound to the old hash and stops working now; keep this one.
  const session = await getAdminSession();
  session.pwd = passwordFingerprint(passwordHash);
  await session.save();

  await writeAudit({
    action: "admin.password_change",
    entity: "admin",
    entityId: admin.id,
    adminId: admin.id,
  });

  return NextResponse.json({ ok: true });
}
