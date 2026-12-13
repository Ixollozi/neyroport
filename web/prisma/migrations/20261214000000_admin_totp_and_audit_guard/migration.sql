-- Second factor (TOTP) for admin accounts. The secret is stored encrypted by the app.
ALTER TABLE "AdminUser"
  ADD COLUMN "totpSecret" TEXT,
  ADD COLUMN "totpEnabledAt" TIMESTAMP(3);

-- Append-only audit trail: the runtime database role may add rows but never change or delete them.
-- The role is created by deploy/db/init (Docker only); locally the block is a no-op.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'neyroport_app') THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON "AuditLog" FROM neyroport_app;
  END IF;
END
$$;
