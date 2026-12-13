/**
 * Local Postgres without Docker.
 * On Windows (esp. elevated shells) starts pg via a Limited scheduled task.
 */
import { spawn } from "child_process";
import fs from "fs";
import net from "net";
import path from "path";
import { fileURLToPath } from "url";
import EmbeddedPostgres from "embedded-postgres";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..", "..");
const databaseDir = path.join(root, "data", "pg");
const logFile = path.join(databaseDir, "server.log");

const user = "neyroport";
const password = "neyroport";
const port = Number(process.env.PGPORT || 5432);
const database = "neyroport";

const binDir = path.join(
  root,
  "node_modules",
  "@embedded-postgres",
  "windows-x64",
  "native",
  "bin",
);
const pgCtl = path.join(binDir, "pg_ctl.exe");

const pg = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
});

function run(cmd, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: root,
      env: { ...process.env, ...env },
      stdio: "inherit",
      shell: true,
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited ${code}`));
    });
  });
}

function waitPort(ms = 20000) {
  const start = Date.now();
  return new Promise(async (resolve, reject) => {
    while (Date.now() - start < ms) {
      const ok = await new Promise((r) => {
        const s = net.connect({ host: "127.0.0.1", port }, () => {
          s.end();
          r(true);
        });
        s.on("error", () => r(false));
      });
      if (ok) return resolve();
      await new Promise((r) => setTimeout(r, 300));
    }
    reject(new Error(`Postgres not listening on :${port}`));
  });
}

async function waitReady(ms = 45000) {
  await waitPort(Math.min(ms, 20000));
  const { Client } = await import("pg");
  const start = Date.now();
  let lastErr;
  while (Date.now() - start < ms) {
    const client = new Client({
      host: "127.0.0.1",
      port,
      user,
      password,
      database: "postgres",
      connectionTimeoutMillis: 2000,
    });
    try {
      await client.connect();
      await client.query("SELECT 1");
      await client.end();
      return;
    } catch (err) {
      lastErr = err;
      try {
        await client.end();
      } catch {
        /* ignore */
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(
    `Postgres not ready on :${port}: ${lastErr?.message || lastErr}`,
  );
}

function startViaScheduledTask() {
  if (process.platform !== "win32" || !fs.existsSync(pgCtl)) {
    return Promise.resolve(false);
  }
  const task = "NeyroportPgDev";
  const args = `-D "${databaseDir}" -l "${logFile}" -o "-p ${port}" start`;
  const ps = `
$ErrorActionPreference = 'Stop'
Unregister-ScheduledTask -TaskName '${task}' -Confirm:$false -ErrorAction SilentlyContinue
$action = New-ScheduledTaskAction -Execute '${pgCtl.replace(/'/g, "''")}' -Argument '${args.replace(/'/g, "''")}'
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName '${task}' -Action $action -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName '${task}'
`;
  return new Promise((resolve) => {
    const child = spawn("powershell", ["-NoProfile", "-Command", ps], {
      stdio: "inherit",
      shell: false,
    });
    child.on("exit", (code) => resolve(code === 0));
    child.on("error", () => resolve(false));
  });
}

async function main() {
  const clusterReady = fs.existsSync(path.join(databaseDir, "PG_VERSION"));
  if (!clusterReady) {
    console.log("Initialising embedded Postgres…");
    await pg.initialise();
  } else {
    console.log("Using existing Postgres data dir…");
  }

  let started = false;
  try {
    console.log(`Starting on :${port}…`);
    await pg.start();
    started = true;
  } catch (err) {
    console.warn("Direct start failed (often Admin on Windows). Using Limited task…");
    console.warn(String(err?.message || err));
    const ok = await startViaScheduledTask();
    if (!ok) throw err;
    started = true;
  }

  if (!started) throw new Error("Could not start Postgres");
  await waitReady();

  const url = `postgresql://${user}:${password}@127.0.0.1:${port}/${database}?connection_limit=10&pool_timeout=20`;
  await run("node", ["scripts/ops/pg-ensure-db.mjs"], {
    DATABASE_URL: url,
    PGHOST: "127.0.0.1",
    PGPORT: String(port),
    PGUSER: user,
    PGPASSWORD: password,
    PGDATABASE: database,
  });
  await run("npx", ["prisma", "migrate", "deploy"], { DATABASE_URL: url });
  await run("npx", ["tsx", "scripts/ops/bootstrap-admin.mjs"], {
    DATABASE_URL: url,
    ADMIN_BOOTSTRAP_EMAIL: process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@neyroport.uz",
    ADMIN_BOOTSTRAP_PASSWORD: process.env.ADMIN_BOOTSTRAP_PASSWORD || "DevOnly-Admin2026",
  });
  if (fs.existsSync(path.join(root, "scripts", "seed-content.mjs"))) {
    await run("npx", ["tsx", "scripts/ops/seed-content.mjs"], { DATABASE_URL: url });
  }

  console.log("\nDB is up. Check http://localhost:3000/api/health → {\"ok\":true,\"db\":true}");
  console.log("  Admin: http://localhost:3000/uz/admin/login");
  console.log("  admin@neyroport.uz / DevOnly-Admin2026 (dev only)");
  console.log("Keep Postgres running, then: npm run dev\n");

  if (process.platform === "win32") {
    // Cluster was started outside this process — exit cleanly.
    return;
  }

  const stop = async () => {
    try {
      await pg.stop();
    } catch {
      /* ignore */
    }
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  await new Promise(() => {});
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
