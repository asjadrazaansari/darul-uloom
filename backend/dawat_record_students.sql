-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
ALTER TABLE dawat_record ADD COLUMN student_count INT NULL;
