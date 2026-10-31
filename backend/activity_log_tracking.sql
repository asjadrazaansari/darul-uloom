-- Run ONCE on the production database BEFORE starting the new backend (prod uses DDL_AUTO=validate).
-- Activity tracking: every sign-in / sign-out / failed sign-in, every change, and whether a change was made from a
-- staff account using access the admin gave. Old lines are kept; the backend tags them (sign-in / change) at start-up.
ALTER TABLE activity_log
  ADD COLUMN kind          VARCHAR(20)  NULL,
  ADD COLUMN user_id       BIGINT       NULL,
  ADD COLUMN username      VARCHAR(60)  NULL,
  ADD COLUMN role          VARCHAR(20)  NULL,
  ADD COLUMN via_grant     BIT          NOT NULL DEFAULT 0,
  ADD COLUMN grant_id      BIGINT       NULL,
  ADD COLUMN grant_module  VARCHAR(30)  NULL,
  ADD COLUMN grant_label   VARCHAR(60)  NULL,
  ADD COLUMN granted_by    VARCHAR(60)  NULL,
  ADD COLUMN ip            VARCHAR(64)  NULL,
  ADD COLUMN device        VARCHAR(120) NULL,
  ADD COLUMN request       VARCHAR(200) NULL,
  ADD KEY ix_activity_user (user_id);
