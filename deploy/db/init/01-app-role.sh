#!/bin/sh
# Runs once, on the first start of an empty database volume.
# Creates the least-privilege role the web app connects with. Migrations and backups
# keep using the owner role (POSTGRES_USER).
set -eu

if [ -z "${APP_DB_PASSWORD:-}" ]; then
  echo "APP_DB_PASSWORD is not set; app role not created" >&2
  exit 1
fi
case "$APP_DB_PASSWORD" in
  *[!A-Za-z0-9._~-]*) echo "APP_DB_PASSWORD may only contain A-Z a-z 0-9 . _ ~ -" >&2; exit 1 ;;
esac

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
CREATE ROLE neyroport_app LOGIN PASSWORD '$APP_DB_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
GRANT CONNECT ON DATABASE "$POSTGRES_DB" TO neyroport_app;
GRANT USAGE ON SCHEMA public TO neyroport_app;
ALTER DEFAULT PRIVILEGES FOR ROLE "$POSTGRES_USER" IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO neyroport_app;
ALTER DEFAULT PRIVILEGES FOR ROLE "$POSTGRES_USER" IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO neyroport_app;
EOSQL
