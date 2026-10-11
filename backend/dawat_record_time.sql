-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update adds the columns automatically.)
ALTER TABLE dawat_record
  ADD COLUMN taken_time TIME NULL AFTER taken_date,
  ADD COLUMN next_time  TIME NULL AFTER next_date;
