-- Only needed on a database where Hibernate is NOT allowed to create tables (prod, DDL_AUTO=validate).
-- Run this once BEFORE starting the new backend. (With DDL_AUTO=update the tables are created automatically.)
CREATE TABLE IF NOT EXISTS support_staff (
  id        BIGINT        NOT NULL AUTO_INCREMENT,
  name      VARCHAR(120)  NOT NULL,
  role      VARCHAR(80)   NOT NULL,
  mobile    VARCHAR(10)   NULL,
  address   VARCHAR(300)  NULL,
  dob       DATE          NULL,
  joined_at DATE          NULL,
  aadhaar   VARCHAR(255)  NULL,
  pan       VARCHAR(255)  NULL,
  bank_name       VARCHAR(100) NULL,
  account_holder  VARCHAR(120) NULL,
  account_number  VARCHAR(255) NULL,
  ifsc            VARCHAR(11)  NULL,
  salary    DECIMAL(12,2) NOT NULL DEFAULT 0,
  active    BIT           NOT NULL DEFAULT 1,
  notes     VARCHAR(500)  NULL,
  temporary_staff BIT          NOT NULL DEFAULT 0,
  event_name      VARCHAR(120) NULL,
  valid_till      DATE         NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS support_staff_document (
  id           BIGINT       NOT NULL AUTO_INCREMENT,
  staff_id     BIGINT       NOT NULL,
  label        VARCHAR(60)  NOT NULL,
  file_id      BIGINT       NOT NULL,
  file_name    VARCHAR(255) NULL,
  content_type VARCHAR(255) NULL,
  size_bytes   BIGINT       NOT NULL,
  added_at     DATETIME(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_ssd_staff FOREIGN KEY (staff_id) REFERENCES support_staff (id),
  CONSTRAINT fk_ssd_file  FOREIGN KEY (file_id)  REFERENCES stored_file (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS support_staff_payment (
  id        BIGINT        NOT NULL AUTO_INCREMENT,
  staff_id  BIGINT        NOT NULL,
  for_month VARCHAR(7)    NOT NULL,
  amount    DECIMAL(12,2) NOT NULL,
  paid_on   DATE          NULL,
  note      VARCHAR(200)  NULL,
  base             DECIMAL(12,2) NULL,
  absent_days      INT           NULL,
  absent_deduction DECIMAL(12,2) NULL,
  other_deduction  DECIMAL(12,2) NULL,
  bonus            DECIMAL(12,2) NULL,
  mode             VARCHAR(30)   NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_ssp_staff FOREIGN KEY (staff_id) REFERENCES support_staff (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------------------------
-- Already created these tables earlier? Run these once instead (skip when DDL_AUTO=update adds them for you):
--   ALTER TABLE support_staff ADD COLUMN pan VARCHAR(255) NULL;
--   ALTER TABLE support_staff_payment
--     ADD COLUMN base DECIMAL(12,2) NULL, ADD COLUMN absent_days INT NULL, ADD COLUMN absent_deduction DECIMAL(12,2) NULL,
--     ADD COLUMN other_deduction DECIMAL(12,2) NULL, ADD COLUMN bonus DECIMAL(12,2) NULL, ADD COLUMN mode VARCHAR(30) NULL;
--
-- Temporary helpers (function / event volunteers) — run once on a table created earlier:
--   ALTER TABLE support_staff ADD COLUMN temporary_staff BIT NOT NULL DEFAULT 0, ADD COLUMN event_name VARCHAR(120) NULL, ADD COLUMN valid_till DATE NULL;
--
-- Bank details (account number is stored encrypted) — run once on a table created earlier:
--   ALTER TABLE support_staff ADD COLUMN bank_name VARCHAR(100) NULL, ADD COLUMN account_holder VARCHAR(120) NULL,
--     ADD COLUMN account_number VARCHAR(255) NULL, ADD COLUMN ifsc VARCHAR(11) NULL;
