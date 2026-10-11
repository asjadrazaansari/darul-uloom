-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update creates it automatically.)
CREATE TABLE IF NOT EXISTS dawat_record (
  id         BIGINT        NOT NULL AUTO_INCREMENT,
  name       VARCHAR(120)  NOT NULL,
  address    VARCHAR(300)  NULL,
  mobile     VARCHAR(15)   NULL,
  purpose    VARCHAR(40)   NOT NULL,
  reason     VARCHAR(300)  NULL,
  taken_date DATE          NULL,
  next_date  DATE          NULL,
  notes      VARCHAR(500)  NULL,
  created_by VARCHAR(60)   NULL,
  created_at DATETIME(6)   NULL,
  PRIMARY KEY (id),
  KEY idx_dawat_record_next (next_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
