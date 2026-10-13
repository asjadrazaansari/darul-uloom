-- Only needed on a database where Hibernate is NOT allowed to create tables (prod, DDL_AUTO=validate).
-- Run once BEFORE starting the new backend. (With DDL_AUTO=update the tables are created automatically.)
-- Subject-wise teaching + attendance: a student can study many subjects (Hindi, English, Math, Marathi), each with a teacher.
CREATE TABLE IF NOT EXISTS student_subject (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  student_id  BIGINT       NOT NULL,
  subject     VARCHAR(40)  NOT NULL,
  teacher_id  BIGINT       NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_subject (student_id, subject),
  KEY ix_student_subject_teacher (teacher_id),
  CONSTRAINT fk_student_subject_student FOREIGN KEY (student_id) REFERENCES student (id),
  CONSTRAINT fk_student_subject_teacher FOREIGN KEY (teacher_id) REFERENCES teacher (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS subject_attendance_record (
  id               BIGINT       NOT NULL AUTO_INCREMENT,
  attendance_date  DATE         NOT NULL,
  student_id       BIGINT       NOT NULL,
  subject          VARCHAR(40)  NOT NULL,
  status           VARCHAR(1)   NOT NULL,
  marked_by        VARCHAR(120) NULL,
  marked_at        DATETIME(6)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subject_att (attendance_date, student_id, subject),
  KEY ix_subject_att_date (attendance_date),
  CONSTRAINT fk_subject_att_student FOREIGN KEY (student_id) REFERENCES student (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
