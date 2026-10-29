-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update creates it automatically.)
CREATE TABLE IF NOT EXISTS contact (
  id         BIGINT        NOT NULL AUTO_INCREMENT,
  name       VARCHAR(120)  NOT NULL,
  mobile     VARCHAR(10)   NOT NULL,
  created_by VARCHAR(60)   NULL,
  created_at DATETIME(6)   NULL,
  PRIMARY KEY (id),
  KEY ix_contact_mobile (mobile)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
