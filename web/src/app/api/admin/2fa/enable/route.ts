import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { decryptSecret, verifyTotp } from "@/server/auth/totp";
import { writeAudit } from "@/server/audit/log";
import { readJsonBody } from "@/server/security/request";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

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
  if (!admin?.totpSecret) {
    return NextResponse.json({ ok: false, error: "not_started" }, { status: 409 });
  }
  if (!verifyTotp(decryptSecret(admin.totpSecret), parsed.data.code)) {
    return NextResponse.json({ ok: false, error: "invalid_code" }, { status: 400 });
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { totpEnabledAt: new Date() },
  });
  await writeAudit({ action: "2fa.enable", entity: "admin", entityId: admin.id, adminId: admin.id });
  return NextResponse.json({ ok: true });
}
