import pg from "pg";

const {
  PGHOST = "127.0.0.1",
  PGPORT = "5432",
  PGUSER = "neyroport",
  PGPASSWORD = "neyroport",
  PGDATABASE = "neyroport",
} = process.env;

const admin = new pg.Client({
  host: PGHOST,
  port: Number(PGPORT),
  user: PGUSER,
  password: PGPASSWORD,
  database: "postgres",
});

await admin.connect();
await admin.query(
  `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
  [PGDATABASE],
);
await admin.query(`DROP DATABASE IF EXISTS "${PGDATABASE}"`);
await admin.query(
  `CREATE DATABASE "${PGDATABASE}" OWNER "${PGUSER}" ENCODING 'UTF8' LC_COLLATE='C' LC_CTYPE='C' TEMPLATE template0`,
);
console.log(`Recreated ${PGDATABASE} as UTF8`);
await admin.end();
