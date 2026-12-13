import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { encryptSecret, generateTotpSecret, otpauthUri } from "@/server/auth/totp";

/** Starts (or restarts) enrolment. The factor is not active until /2fa/enable succeeds. */
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const admin = await prisma.adminUser.findUnique({ where: { id: auth.adminId } });
  if (!admin) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (admin.totpEnabledAt) {
    return NextResponse.json({ ok: false, error: "already_enabled" }, { status: 409 });
  }

  const secret = generateTotpSecret();
  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { totpSecret: encryptSecret(secret), totpEnabledAt: null },
  });

  return NextResponse.json({ ok: true, secret, uri: otpauthUri(secret, admin.email) });
}
