import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { hashPassword } from "@/server/auth/password";
import { writeAudit } from "@/server/audit/log";
import { adminPasswordSchema } from "@/server/auth/password-policy";
import { readJsonBody } from "@/server/security/request";

const createSchema = z.object({
  email: z.string().email().max(200),
  password: adminPasswordSchema,
});

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const users = await prisma.adminUser.findMany({
    select: { id: true, email: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ ok: true, users });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(req, 4 * 1024);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ ok: false, error: "exists" }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.adminUser.create({
    data: { email, passwordHash },
    select: { id: true, email: true, createdAt: true },
  });

  await writeAudit({
    action: "admin.create",
    entity: "admin",
    entityId: user.id,
    adminId: auth.adminId,
    meta: { email: user.email },
  });

  return NextResponse.json({ ok: true, user });
}
