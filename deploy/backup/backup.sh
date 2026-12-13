#!/bin/sh
# Encrypted daily database dump, weekly media archive, and lead retention.
# Backups are encrypted with age to BACKUP_AGE_RECIPIENT (a public key). The private
# key is never stored on the server.
set -eu
set -o pipefail 2>/dev/null || true

: "${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT (age public key); refusing to write unencrypted backups}"
command -v age >/dev/null 2>&1 || apk add --no-cache age >/dev/null

STAMP=$(date +%Y%m%d_%H%M%S)
mkdir -p "$BACKUP_DIR/db" "$BACKUP_DIR/media"

# Personal data retention: leads older than LEAD_RETENTION_DAYS are deleted.
RETENTION_DAYS=${LEAD_RETENTION_DAYS:-365}
case "$RETENTION_DAYS" in
  ''|*[!0-9]*) echo "LEAD_RETENTION_DAYS must be a number" >&2; exit 1 ;;
esac
psql -v ON_ERROR_STOP=1 -q -c "DELETE FROM \"Lead\" WHERE \"createdAt\" < now() - make_interval(days => ${RETENTION_DAYS});"

# Daily encrypted DB dump, keep 14. Written to a .part file and renamed only on success.
DB_OUT="$BACKUP_DIR/db/neyroport_${STAMP}.dump.age"
if pg_dump -Fc | age -r "$BACKUP_AGE_RECIPIENT" -o "$DB_OUT.part"; then
  mv "$DB_OUT.part" "$DB_OUT"
else
  rm -f "$DB_OUT.part"
  echo "database backup FAILED $STAMP" >&2
  exit 1
fi
find "$BACKUP_DIR/db" -type f -name '*.dump.age' -mtime +14 -delete

# Weekly encrypted media archive on Sundays, keep 4.
DOW=$(date +%u)
if [ "$DOW" = "7" ] && [ -d /media ]; then
  MEDIA_OUT="$BACKUP_DIR/media/media_${STAMP}.tar.gz.age"
  if tar -czf - -C /media . | age -r "$BACKUP_AGE_RECIPIENT" -o "$MEDIA_OUT.part"; then
    mv "$MEDIA_OUT.part" "$MEDIA_OUT"
  else
    rm -f "$MEDIA_OUT.part"
    echo "media backup FAILED $STAMP" >&2
    exit 1
  fi
  find "$BACKUP_DIR/media" -type f -name '*.tar.gz.age' -mtime +28 -delete
fi

echo "backup ok $STAMP"
