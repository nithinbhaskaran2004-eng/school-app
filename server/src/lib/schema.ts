/**
 * Full SQLite schema. Every statement is idempotent so the API can call this
 * on boot without a migration tool.
 */
export const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('student','parent','teacher','admin')),
  full_name     TEXT NOT NULL,
  phone         TEXT NOT NULL DEFAULT '',
  photo_url     TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classes (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  section          TEXT NOT NULL DEFAULT '',
  class_teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS subjects (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  code       TEXT NOT NULL DEFAULT '',
  class_id   TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS students (
  id            TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  class_id      TEXT REFERENCES classes(id) ON DELETE SET NULL,
  roll_no       TEXT NOT NULL DEFAULT '',
  admission_no  TEXT NOT NULL DEFAULT '',
  date_of_birth TEXT NOT NULL DEFAULT '',
  blood_group   TEXT NOT NULL DEFAULT '',
  address       TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS parents (
  id                 TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  emergency_name     TEXT NOT NULL DEFAULT '',
  emergency_phone    TEXT NOT NULL DEFAULT '',
  emergency_relation TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS parent_students (
  parent_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'Parent',
  PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS teachers (
  id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  employee_no TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS attendance (
  id            TEXT PRIMARY KEY,
  student_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date          TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('present','absent','late','leave')),
  note          TEXT NOT NULL DEFAULT '',
  marked_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS homework (
  id          TEXT PRIMARY KEY,
  class_id    TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id  TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id  TEXT REFERENCES users(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_date    TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS homework_submissions (
  homework_id  TEXT NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
  student_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  note         TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (homework_id, student_id)
);

CREATE TABLE IF NOT EXISTS marks (
  id         TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  title      TEXT NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('test','quiz')),
  score      REAL NOT NULL,
  total      REAL NOT NULL,
  date       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
  id           TEXT PRIMARY KEY,
  class_id     TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id   TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL DEFAULT '',
  resource_url TEXT,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notices (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL DEFAULT '',
  category     TEXT NOT NULL CHECK (category IN ('urgent','general','event')),
  author_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  published_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notice_reads (
  notice_id TEXT NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at   TEXT NOT NULL,
  PRIMARY KEY (notice_id, user_id)
);

CREATE TABLE IF NOT EXISTS events (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type        TEXT NOT NULL CHECK (type IN ('event','exam','holiday')),
  start_date  TEXT NOT NULL,
  end_date    TEXT,
  class_id    TEXT REFERENCES classes(id) ON DELETE CASCADE,
  created_by  TEXT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS faqs (
  id         TEXT PRIMARY KEY,
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT 'General',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS help_requests (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject    TEXT NOT NULL,
  message    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meetings (
  id         TEXT PRIMARY KEY,
  parent_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  time_slot  TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','cancelled')),
  note       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS threads (
  id              TEXT PRIMARY KEY,
  parent_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  teacher_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_at TEXT,
  UNIQUE (parent_id, teacher_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id         TEXT PRIMARY KEY,
  thread_id  TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  sender_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at    TEXT
);

CREATE TABLE IF NOT EXISTS password_resets (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at    TEXT
);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance (student_id, date);
CREATE INDEX IF NOT EXISTS idx_homework_class_due ON homework (class_id, due_date);
CREATE INDEX IF NOT EXISTS idx_marks_student ON marks (student_id, date);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages (thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_meetings_parent ON meetings (parent_id, date);
CREATE INDEX IF NOT EXISTS idx_meetings_teacher ON meetings (teacher_id, date);
`
