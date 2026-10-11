-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update creates it automatically.)
CREATE TABLE IF NOT EXISTS fatiha_visit (
  id             BIGINT         NOT NULL AUTO_INCREMENT,
  visit_date     DATE           NOT NULL,
  visit_time     VARCHAR(20)    NULL,
  purpose        VARCHAR(40)    NOT NULL,
  details        VARCHAR(300)   NULL,
  on_behalf_of   VARCHAR(120)   NOT NULL,
  visitor_name   VARCHAR(120)   NOT NULL,
  mobile         VARCHAR(15)    NULL,
  address        VARCHAR(300)   NULL,
  students_count INT            NOT NULL,
  student_names  VARCHAR(1000)  NULL,
  accompanied_by VARCHAR(120)   NULL,
  hadiya         DECIMAL(12,2)  NULL,
  notes          VARCHAR(500)   NULL,
  created_by     VARCHAR(60)    NULL,
  created_at     DATETIME(6)    NULL,
  PRIMARY KEY (id),
  KEY idx_fatiha_visit_date (visit_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
