-- Only needed on a database where Hibernate is NOT allowed to create tables (prod, DDL_AUTO=validate).
-- Run this once BEFORE starting the new backend. (With DDL_AUTO=update the table is created automatically.)
CREATE TABLE IF NOT EXISTS student_document (
  id           BIGINT       NOT NULL AUTO_INCREMENT,
  student_id   BIGINT       NOT NULL,
  label        VARCHAR(60)  NOT NULL,
  file_id      BIGINT       NOT NULL,
  file_name    VARCHAR(255) NULL,
  content_type VARCHAR(255) NULL,
  size_bytes   BIGINT       NOT NULL,
  added_at     DATETIME(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_student_document_student FOREIGN KEY (student_id) REFERENCES student (id),
  CONSTRAINT fk_student_document_file FOREIGN KEY (file_id) REFERENCES stored_file (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
