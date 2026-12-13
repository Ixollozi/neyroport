/**
 * One-shot: data/leads.json → Postgres Lead table.
 * Usage: node --env-file=.env scripts/ops/migrate-leads-json.mjs
 * or: npx tsx scripts/ops/migrate-leads-json.mjs
 */
import { promises as fs } from "fs";
import path from "path";
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const file = path.join(process.cwd(), "data", "leads.json");

async function main() {
  let raw;
  try {
    raw = await fs.readFile(file, "utf8");
  } catch {
    console.log("No data/leads.json — nothing to migrate");
    return;
  }
  const leads = JSON.parse(raw);
  if (!Array.isArray(leads) || !leads.length) {
    console.log("leads.json empty");
    return;
  }

  let inserted = 0;
  for (const item of leads) {
    if (!item?.name || !item?.phone) continue;
    const existing = item.id
      ? await prisma.lead.findUnique({ where: { id: String(item.id) } })
      : null;
    if (existing) continue;
    await prisma.lead.create({
      data: {
        id: item.id ? String(item.id) : undefined,
        name: String(item.name).slice(0, 120),
        phone: String(item.phone).slice(0, 40),
        message: String(item.message || "").slice(0, 2000),
        consent: Boolean(item.consent ?? true),
        createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
      },
    });
    inserted += 1;
  }
  console.log(`Migrated ${inserted} leads from leads.json`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
