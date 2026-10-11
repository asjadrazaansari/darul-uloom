-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (With DDL_AUTO=update Hibernate adds the column by itself.)
ALTER TABLE student ADD COLUMN details VARCHAR(8000) NULL;
