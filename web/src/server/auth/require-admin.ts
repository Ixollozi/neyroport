import { NextResponse } from "next/server";
import { getAdminSession, assertSameOrigin } from "./session";
import { sessionSecretInsecure } from "./session-options";
import { isIdleExpired, passwordFingerprint } from "./session-state";
import { prisma } from "@/server/db";
import { createRateLimiter, getClientIp } from "@/server/security/rate-limit";

const mutationsPerAdmin = createRateLimiter({ windowMs: 60_000, max: 120, maxKeys: 2_000 });

function unauthorized() {
  return {
    ok: false as const,
    response: NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 }),
  };
}

export async function requireAdmin(req?: Request) {
  const mutating = !!req && req.method !== "GET" && req.method !== "HEAD";
  if (req && mutating && !assertSameOrigin(req)) {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "csrf" }, { status: 403 }),
    };
  }

  const session = await getAdminSession();
  if (sessionSecretInsecure || !session.isLoggedIn || !session.adminId) {
    return unauthorized();
  }

  // Idle timeout: an inactive session is destroyed, not just ignored.
  if (isIdleExpired(session)) {
    session.destroy();
    return unauthorized();
  }

  // The session is bound to the password it was created with. Changing the password
  // (or removing the account) invalidates every other session.
  const admin = await prisma.adminUser.findUnique({
    where: { id: session.adminId },
    select: { id: true, email: true, passwordHash: true },
  });
  if (!admin || session.pwd !== passwordFingerprint(admin.passwordHash)) {
    session.destroy();
    return unauthorized();
  }

  if (req && mutating) {
    const limit = mutationsPerAdmin.hit(`${session.adminId}|${getClientIp(req)}`);
    if (!limit.ok) {
      return {
        ok: false as const,
        response: NextResponse.json(
          {
            ok: false,
            error: "rate_limited",
            message: `Слишком много изменений подряд. Подождите ${limit.retryAfterSec} с.`,
          },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
        ),
      };
    }
  }

  session.lastSeen = Date.now();
  await session.save();

  return {
    ok: true as const,
    adminId: admin.id,
    email: admin.email,
    session,
  };
}
