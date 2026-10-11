-- Only needed on a database where Hibernate is NOT allowed to change tables (prod, DDL_AUTO=validate).
-- Run this once BEFORE starting the new backend. (With DDL_AUTO=update the column is added automatically.)
ALTER TABLE student ADD COLUMN profile TEXT NULL;
