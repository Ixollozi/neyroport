import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { assertSameOrigin, getAdminSession } from "@/server/auth/session";
import { sessionSecretInsecure } from "@/server/auth/session-options";
import { markLoggedIn, markPending } from "@/server/auth/session-state";
import { writeAudit } from "@/server/audit/log";
import { createRequestLogger } from "@/server/logging/logger";
import { createRateLimiter, getClientIp } from "@/server/security/rate-limit";
import { BodyTooLargeError, readJsonBody } from "@/server/security/request";

const schema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

const FIFTEEN_MIN = 15 * 60_000;
const failuresByIpEmail = createRateLimiter({ windowMs: FIFTEEN_MIN, max: 5 });
const failuresByIp = createRateLimiter({ windowMs: FIFTEEN_MIN, max: 20 });

// Unknown emails still pay the full bcrypt cost, so response time does not reveal
// which admin emails exist.
let dummyHash: Promise<string> | null = null;
function getDummyHash() {
  dummyHash ??= hashPassword(randomBytes(24).toString("hex"));
  return dummyHash;
}

function tooMany(retryAfterSec: number) {
  const min = Math.max(1, Math.ceil(retryAfterSec / 60));
  return NextResponse.json(
    {
      ok: false,
      error: "rate_limited",
      message: `Слишком много неудачных попыток входа. Попробуйте через ${min} мин.`,
    },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}

export async function POST(req: Request) {
  const log = createRequestLogger("/api/admin/login");
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "csrf" }, { status: 403 });
  }

  if (sessionSecretInsecure) {
    log.error({}, "SESSION_SECRET is missing or uses the public dev value");
    return NextResponse.json(
      { ok: false, error: "unavailable", message: "Вход временно отключён: не настроен ключ сессий." },
      { status: 503 },
    );
  }

  const ip = getClientIp(req);
  const ipGate = failuresByIp.peek(ip);
  if (!ipGate.ok) return tooMany(ipGate.retryAfterSec);

  let body: unknown;
  try {
    body = await readJsonBody(req, 4 * 1024);
  } catch (error) {
    const status = error instanceof BodyTooLargeError ? 413 : 400;
    return NextResponse.json({ ok: false, error: "invalid" }, { status });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const key = `${ip}|${email}`;
  const keyGate = failuresByIpEmail.peek(key);
  if (!keyGate.ok) return tooMany(keyGate.retryAfterSec);

  try {
    const admin = await prisma.adminUser.findUnique({ where: { email } });
    const valid = await verifyPassword(
      parsed.data.password,
      admin?.passwordHash ?? (await getDummyHash()),
    );
    if (!admin || !valid) {
      failuresByIpEmail.hit(key);
      failuresByIp.hit(ip);
      log.warn({ email, ip }, "admin login failed");
      return NextResponse.json({ ok: false, error: "invalid" }, { status: 401 });
    }

    failuresByIpEmail.reset(key);
    const session = await getAdminSession();

    // Accounts with a second factor get a pending session; it becomes a login only
    // after a valid TOTP code (POST /api/admin/login/totp).
    if (admin.totpEnabledAt) {
      markPending(session, admin.id);
      await session.save();
      return NextResponse.json({ ok: true, step: "totp" });
    }

    markLoggedIn(session, admin);
    await session.save();

    await writeAudit({
      action: "login",
      entity: "admin",
      entityId: admin.id,
      adminId: admin.id,
    });

    log.info({ adminId: admin.id }, "admin login ok");
    return NextResponse.json({ ok: true, step: "done", email: admin.email });
  } catch (error) {
    log.error({ err: error }, "admin login error");
    return NextResponse.json(
      { ok: false, error: "unavailable", message: "Сервер недоступен. Попробуйте через минуту." },
      { status: 503 },
    );
  }
}
