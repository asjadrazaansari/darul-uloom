-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- Access control: the admin gives a staff login access to a section of the portal, for a limited time or until removed.
CREATE TABLE IF NOT EXISTS access_grant (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  user_id     BIGINT       NOT NULL,
  module      VARCHAR(30)  NOT NULL,
  read_only   BIT          NOT NULL,
  starts_at   DATETIME(6)  NOT NULL,
  expires_at  DATETIME(6)  NULL,
  note        VARCHAR(200) NULL,
  granted_by  VARCHAR(60)  NULL,
  created_at  DATETIME(6)  NULL,
  revoked_at  DATETIME(6)  NULL,
  revoked_by  VARCHAR(60)  NULL,
  PRIMARY KEY (id),
  KEY ix_access_grant_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
