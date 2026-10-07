-- Only needed on a database where Hibernate is NOT allowed to create tables (prod, DDL_AUTO=validate).
-- Run once BEFORE starting the new backend. (With DDL_AUTO=update the table is created automatically.)
CREATE TABLE IF NOT EXISTS gallery_image (
  id         BIGINT       NOT NULL AUTO_INCREMENT,
  title      VARCHAR(120) NOT NULL,
  category   VARCHAR(60)  NOT NULL,
  url        VARCHAR(500) NOT NULL,
  public_id  VARCHAR(255) NOT NULL,
  added_at   DATETIME(6)  NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
