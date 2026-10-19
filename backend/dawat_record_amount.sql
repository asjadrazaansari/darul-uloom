-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update adds the columns automatically.)
ALTER TABLE dawat_record
  ADD COLUMN amount       DECIMAL(12,2) NULL AFTER student_count,
  ADD COLUMN donation_ref VARCHAR(30)   NULL AFTER amount;
