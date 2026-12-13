import net from "net";
import pg from "pg";

const {
  PGHOST = "127.0.0.1",
  PGPORT = "5432",
  PGUSER = "neyroport",
  PGPASSWORD = "neyroport",
  PGDATABASE = "neyroport",
} = process.env;

async function waitPort(host, port, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const ok = await new Promise((resolve) => {
      const s = net.connect({ host, port: Number(port) }, () => {
        s.end();
        resolve(true);
      });
      s.on("error", () => resolve(false));
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Postgres not listening on ${host}:${port}`);
}

await waitPort(PGHOST, PGPORT);

const admin = new pg.Client({
  host: PGHOST,
  port: Number(PGPORT),
  user: PGUSER,
  password: PGPASSWORD,
  database: "postgres",
});
await admin.connect();
const { rows } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [
  PGDATABASE,
]);
if (!rows.length) {
  await admin.query(
    `CREATE DATABASE "${PGDATABASE}" OWNER "${PGUSER}" ENCODING 'UTF8' LC_COLLATE='C' LC_CTYPE='C' TEMPLATE template0`,
  );
  console.log(`Created database ${PGDATABASE} (UTF8)`);
} else {
  console.log(`Database ${PGDATABASE} exists`);
}
await admin.end();
