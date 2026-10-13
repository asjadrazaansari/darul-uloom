-- Only needed on a database where Hibernate is NOT allowed to alter tables (prod, DDL_AUTO=validate).
-- Run this once BEFORE starting the new backend. (With DDL_AUTO=update the column is added automatically.)
-- Adds the "area" of a Sadqa Box so the register can be filtered / sorted area-wise.
ALTER TABLE sadqa_box ADD COLUMN area VARCHAR(150) NULL;
