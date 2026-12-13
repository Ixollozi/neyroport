import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth/require-admin";
import { prisma } from "@/server/db";

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    // The login page only probes for an existing session; answering 200 keeps the
    // browser console free of a 401 for every visitor of the login form.
    if (new URL(req.url).searchParams.get("probe") === "1") {
      return NextResponse.json({ ok: false, authenticated: false });
    }
    return auth.response;
  }
  const admin = await prisma.adminUser.findUnique({
    where: { id: auth.adminId },
    select: { totpEnabledAt: true },
  });
  return NextResponse.json({
    ok: true,
    authenticated: true,
    email: auth.email,
    adminId: auth.adminId,
    totpEnabled: !!admin?.totpEnabledAt,
  });
}
