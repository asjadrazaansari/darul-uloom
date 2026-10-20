-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update adds the columns automatically.)
-- Existing records become ACCEPTED; new website requests are saved as PENDING until the admin accepts / rejects them.
ALTER TABLE dawat_record
  ADD COLUMN status      VARCHAR(12) NOT NULL DEFAULT 'ACCEPTED',
  ADD COLUMN reviewed_by VARCHAR(60) NULL,
  ADD COLUMN reviewed_at DATETIME(6) NULL;
