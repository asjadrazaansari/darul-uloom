-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- Sadqa Box requests get a new status DELIVERED. Make sure the status column is a plain VARCHAR so it can hold it.
-- (Safe to run if it already is VARCHAR(20).)
ALTER TABLE sadqa_request MODIFY status VARCHAR(20) NOT NULL;
