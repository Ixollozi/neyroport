import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations run with the owner role (MIGRATE_DATABASE_URL) when it is set; the app
// itself connects with DATABASE_URL, which is a least-privilege role in production.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || "",
  },
});
