PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

-- ─── Registry ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS trackers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  route       TEXT NOT NULL,          -- e.g. "career-roadmap.html"
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1
);

-- ─── Career Roadmap ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roadmap_stages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  stage_order INTEGER UNIQUE NOT NULL,
  title       TEXT NOT NULL,
  subtitle    TEXT NOT NULL,
  goal        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roadmap_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  stage_id   INTEGER NOT NULL REFERENCES roadmap_stages(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK(kind IN ('learn','build','checkpoint')),
  content    TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_done    INTEGER NOT NULL DEFAULT 0,
  done_at    TEXT
);

-- ─── Workout ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS workout_days (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  day_of_week INTEGER UNIQUE NOT NULL, -- 0=Sun … 6=Sat
  slug        TEXT UNIQUE NOT NULL,
  title       TEXT NOT NULL,
  time_label  TEXT NOT NULL DEFAULT '',
  meta        TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT ''  -- for run days / rest days
);

CREATE TABLE IF NOT EXISTS workout_exercises (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  day_id      INTEGER NOT NULL REFERENCES workout_days(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  target_area TEXT NOT NULL DEFAULT '',
  sets_reps   TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS workout_exercise_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  exercise_id INTEGER NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  log_date    TEXT NOT NULL,          -- YYYY-MM-DD
  is_done     INTEGER NOT NULL DEFAULT 0,
  done_at     TEXT,
  UNIQUE(exercise_id, log_date)
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_date TEXT NOT NULL,         -- YYYY-MM-DD
  started_at   TEXT NOT NULL,         -- ISO-8601
  ended_at     TEXT NOT NULL,
  duration_ms  INTEGER NOT NULL DEFAULT 0,
  notes        TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS workout_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
