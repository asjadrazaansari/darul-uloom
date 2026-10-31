-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (With DDL_AUTO=update Hibernate adds the columns by itself.)
ALTER TABLE teacher ADD COLUMN dob DATE NULL;
ALTER TABLE teacher ADD COLUMN designation VARCHAR(60) NULL;
ALTER TABLE teacher ADD COLUMN aadhaar VARCHAR(255) NULL;
ALTER TABLE teacher ADD COLUMN pan VARCHAR(255) NULL;

-- Bank details (account number is stored encrypted, like Aadhaar / PAN)
ALTER TABLE teacher ADD COLUMN bank_name VARCHAR(100) NULL;
ALTER TABLE teacher ADD COLUMN account_holder VARCHAR(120) NULL;
ALTER TABLE teacher ADD COLUMN account_number VARCHAR(255) NULL;
ALTER TABLE teacher ADD COLUMN ifsc VARCHAR(11) NULL;
