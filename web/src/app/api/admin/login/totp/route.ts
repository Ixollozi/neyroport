import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { assertSameOrigin, getAdminSession } from "@/server/auth/session";
import { sessionSecretInsecure } from "@/server/auth/session-options";
import { isPendingFresh, markLoggedIn } from "@/server/auth/session-state";
import { decryptSecret, verifyTotp } from "@/server/auth/totp";
import { writeAudit } from "@/server/audit/log";
import { createRateLimiter, getClientIp } from "@/server/security/rate-limit";
import { readJsonBody } from "@/server/security/request";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });
const attemptsPerIp = createRateLimiter({ windowMs: 15 * 60_000, max: 10 });

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "csrf" }, { status: 403 });
  }
  if (sessionSecretInsecure) {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }

  const ip = getClientIp(req);
  const gate = attemptsPerIp.peek(ip);
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, 1024);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const session = await getAdminSession();
  if (!isPendingFresh(session) || !session.pendingAdminId) {
    return NextResponse.json({ ok: false, error: "expired" }, { status: 401 });
  }

  const admin = await prisma.adminUser.findUnique({ where: { id: session.pendingAdminId } });
  if (!admin || !admin.totpEnabledAt || !admin.totpSecret) {
    return NextResponse.json({ ok: false, error: "expired" }, { status: 401 });
  }

  const secret = decryptSecret(admin.totpSecret);
  if (!verifyTotp(secret, parsed.data.code)) {
    attemptsPerIp.hit(ip);
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 401 });
  }

  markLoggedIn(session, admin);
  await session.save();
  await writeAudit({ action: "login", entity: "admin", entityId: admin.id, adminId: admin.id });
  return NextResponse.json({ ok: true, email: admin.email });
}
