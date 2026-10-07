-- Only needed on a database where Hibernate is NOT allowed to change tables (prod, DDL_AUTO=validate).
-- Run once BEFORE starting the new backend. (With DDL_AUTO=update the columns are added automatically.)
ALTER TABLE stored_file
  ADD COLUMN cloud_public_id     VARCHAR(255) NULL,
  ADD COLUMN cloud_resource_type VARCHAR(20)  NULL;
