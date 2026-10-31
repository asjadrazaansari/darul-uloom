-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- (Local / DDL_AUTO=update creates the table automatically.)
-- Bell notifications: one row per login for every new website request (admission application, Dawat request, Sadqa Box request).
CREATE TABLE IF NOT EXISTS portal_notification (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  user_id     BIGINT       NOT NULL,
  kind        VARCHAR(20)  NOT NULL,
  module      VARCHAR(30)  NOT NULL,
  title       VARCHAR(120) NOT NULL,
  body        VARCHAR(300) NULL,
  ref_no      VARCHAR(40)  NULL,
  created_at  DATETIME(6)  NOT NULL,
  read_at     DATETIME(6)  NULL,
  PRIMARY KEY (id),
  KEY ix_portal_notification_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Phone / desktop push alerts: one row per device that allowed alerts.
CREATE TABLE IF NOT EXISTS push_subscription (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  user_id     BIGINT       NOT NULL,
  endpoint    VARCHAR(700) NOT NULL,
  p256dh      VARCHAR(200) NOT NULL,
  auth        VARCHAR(100) NOT NULL,
  created_at  DATETIME(6)  NOT NULL,
  PRIMARY KEY (id),
  KEY ix_push_subscription_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
