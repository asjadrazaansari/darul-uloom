-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- Adds the inspection columns of the Sadqa Box register.
ALTER TABLE sadqa_box
  ADD COLUMN inspected_by   VARCHAR(120) NULL,
  ADD COLUMN box_place      VARCHAR(150) NULL,
  ADD COLUMN last_inspected DATE         NULL,
  ADD COLUMN box_condition  VARCHAR(40)  NULL;
