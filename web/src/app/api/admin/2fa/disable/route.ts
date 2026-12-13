import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { verifyPassword } from "@/server/auth/password";
import { decryptSecret, verifyTotp } from "@/server/auth/totp";
import { writeAudit } from "@/server/audit/log";
import { readJsonBody } from "@/server/security/request";

const schema = z.object({
  password: z.string().min(1).max(200),
  code: z.string().regex(/^\d{6}$/),
});

/** Turning the second factor off needs both the password and a current code. */
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(req, 1024);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });

  const admin = await prisma.adminUser.findUnique({ where: { id: auth.adminId } });
  if (!admin || !admin.totpSecret || !admin.totpEnabledAt) {
    return NextResponse.json({ ok: false, error: "not_enabled" }, { status: 409 });
  }
  const passwordOk = await verifyPassword(parsed.data.password, admin.passwordHash);
  const codeOk = verifyTotp(decryptSecret(admin.totpSecret), parsed.data.code);
  if (!passwordOk || !codeOk) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { totpSecret: null, totpEnabledAt: null },
  });
  await writeAudit({ action: "2fa.disable", entity: "admin", entityId: admin.id, adminId: admin.id });
  return NextResponse.json({ ok: true });
}
