-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
CREATE TABLE IF NOT EXISTS dawat_entry (
  id         BIGINT       NOT NULL AUTO_INCREMENT,
  from_date  DATE         NOT NULL,
  students   INT          NOT NULL,
  reason     VARCHAR(300) NOT NULL,
  notes      VARCHAR(300) NULL,
  created_by VARCHAR(60)  NULL,
  created_at DATETIME(6)  NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
