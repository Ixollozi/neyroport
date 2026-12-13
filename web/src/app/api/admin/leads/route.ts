import { NextResponse } from "next/server";
import { LeadStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/auth/require-admin";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const q = url.searchParams.get("q")?.trim();
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const sort = url.searchParams.get("sort") || "createdAt";
  const dir = url.searchParams.get("dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("pageSize") || 50) || 50),
  );

  const where: Prisma.LeadWhereInput = {};

  if (status && Object.values(LeadStatus).includes(status as LeadStatus)) {
    where.status = status as LeadStatus;
  }
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
      { message: { contains: q, mode: "insensitive" } },
    ];
  }
  if (from || to) {
    where.createdAt = {};
    if (from) {
      const d = new Date(from);
      if (!Number.isNaN(d.getTime())) where.createdAt.gte = d;
    }
    if (to) {
      const d = new Date(to);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        where.createdAt.lte = d;
      }
    }
  }

  const orderBy: Prisma.LeadOrderByWithRelationInput =
    sort === "name"
      ? { name: dir }
      : sort === "status"
        ? { status: dir }
        : { createdAt: dir };

  const [leads, total, counts] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.lead.count({ where }),
    prisma.lead.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counters = {
    new: 0,
    in_progress: 0,
    done: 0,
    total: 0,
  };
  for (const row of counts) {
    counters[row.status] = row._count._all;
    counters.total += row._count._all;
  }

  return NextResponse.json({
    ok: true,
    leads,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    counters,
  });
}
