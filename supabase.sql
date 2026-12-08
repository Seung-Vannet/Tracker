-- ============================================================================
-- Personal Tracker Hub — Supabase (PostgreSQL) Schema & Seed
-- Paste this entire file into Supabase → SQL Editor → Run
-- ============================================================================

-- 1. Registry
CREATE TABLE IF NOT EXISTS trackers (
  id          SERIAL PRIMARY KEY,
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  route       TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1
);

-- 2. Career Roadmap
CREATE TABLE IF NOT EXISTS roadmap_stages (
  id          SERIAL PRIMARY KEY,
  stage_order INTEGER UNIQUE NOT NULL,
  title       TEXT NOT NULL,
  subtitle    TEXT NOT NULL,
  goal        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roadmap_items (
  id         SERIAL PRIMARY KEY,
  stage_id   INTEGER NOT NULL REFERENCES roadmap_stages(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('learn', 'build', 'checkpoint')),
  content    TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_done    INTEGER NOT NULL DEFAULT 0,
  done_at    TIMESTAMPTZ
);

-- 3. Workout
CREATE TABLE IF NOT EXISTS workout_days (
  id          SERIAL PRIMARY KEY,
  day_of_week INTEGER UNIQUE NOT NULL, -- 0=Sun .. 6=Sat
  slug        TEXT UNIQUE NOT NULL,
  title       TEXT NOT NULL,
  time_label  TEXT NOT NULL DEFAULT '',
  meta        TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS workout_exercises (
  id          SERIAL PRIMARY KEY,
  day_id      INTEGER NOT NULL REFERENCES workout_days(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  target_area TEXT NOT NULL DEFAULT '',
  sets_reps   TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS workout_exercise_logs (
  id          SERIAL PRIMARY KEY,
  exercise_id INTEGER NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  log_date    DATE NOT NULL,
  is_done     INTEGER NOT NULL DEFAULT 0,
  done_at     TIMESTAMPTZ,
  UNIQUE (exercise_id, log_date)
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id           SERIAL PRIMARY KEY,
  session_date DATE NOT NULL,
  started_at   TIMESTAMPTZ NOT NULL,
  ended_at     TIMESTAMPTZ NOT NULL,
  duration_ms  INTEGER NOT NULL DEFAULT 0,
  notes        TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS workout_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

-- ── Row Level Security (RLS) ────────────────────────────────────────────────
-- Allows the static GitHub Pages frontend (using your anon key) to read/write.
-- Note: For write protection later, you can enable Supabase Auth and restrict
-- write policies to authenticated users.

ALTER TABLE trackers              ENABLE ROW LEVEL SECURITY;
ALTER TABLE roadmap_stages        ENABLE ROW LEVEL SECURITY;
ALTER TABLE roadmap_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_days          ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_exercises     ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_exercise_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_sessions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_settings      ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'trackers', 'roadmap_stages', 'roadmap_items',
    'workout_days', 'workout_exercises', 'workout_exercise_logs',
    'workout_sessions', 'workout_settings'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON %I', t, t);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON %I FOR ALL USING (true) WITH CHECK (true)', t, t);
  END LOOP;
END $$;

-- ── Seed Data (Idempotent) ──────────────────────────────────────────────────

INSERT INTO trackers (slug, name, description, route, sort_order) VALUES
  ('career-roadmap', 'Career Roadmap', 'IT student -> ML / Data Engineer progression plan', 'career-roadmap.html', 1),
  ('workout',        'Workout',        'Hybrid 5-day running + weight-lifting routine',    'workout.html',        2)
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  s0 INT; s1 INT; s2 INT; s3 INT; s4 INT; s5 INT;
  d_sun INT; d_mon INT; d_tue INT; d_wed INT; d_thu INT; d_fri INT; d_sat INT;
BEGIN
  -- Seed Roadmap only if empty
  IF (SELECT COUNT(*) FROM roadmap_stages) = 0 THEN
    INSERT INTO roadmap_stages (stage_order, title, subtitle, goal) VALUES
      (0, 'Learn by hand and apply',     'Start here',    'Build real skills yourself, and apply while you learn.') RETURNING id INTO s0;
    INSERT INTO roadmap_stages (stage_order, title, subtitle, goal) VALUES
      (1, 'Junior developer or analyst', 'First job',     'Turn learning into experience. This job builds the gap.') RETURNING id INTO s1;
    INSERT INTO roadmap_stages (stage_order, title, subtitle, goal) VALUES
      (2, 'Data-facing role',            'The bridge',    'Move closer to data: Data Engineer, Analytics Engineer, or a developer on a data-heavy team.') RETURNING id INTO s2;
    INSERT INTO roadmap_stages (stage_order, title, subtitle, goal) VALUES
      (3, 'AI-facing work',              'The ML switch', 'Join teams that ship models or AI features.') RETURNING id INTO s3;
    INSERT INTO roadmap_stages (stage_order, title, subtitle, goal) VALUES
      (4, 'ML or data engineer',         'Target role',   'The title this plan is aimed at, backed by real experience.') RETURNING id INTO s4;
    INSERT INTO roadmap_stages (stage_order, title, subtitle, goal) VALUES
      (5, 'Senior and beyond',           'Long term',     'The edge becomes judgment.') RETURNING id INTO s5;

    INSERT INTO roadmap_items (stage_id, kind, content, sort_order) VALUES
      -- Stage 0
      (s0, 'learn', 'Python by hand: functions, data structures, OOP, files, errors, pytest (Harvard CS50P)', 0),
      (s0, 'learn', 'SQL on PostgreSQL: joins, aggregations, CTEs, window functions, schema design (SQLBolt -> pgexercises.com)', 1),
      (s0, 'learn', 'Git and Linux command line, then Docker basics (Pro Git, Docker Get Started)', 2),
      (s0, 'learn', 'Backend basics: HTTP, REST, JSON, official FastAPI tutorial', 3),
      (s0, 'learn', 'Apply for: Junior Software/Backend Developer, Python Developer, Software Engineer Intern, Junior DevOps Intern, Junior Data Analyst. QA automation or technical support as backup.', 4),
      (s0, 'build', 'A Python CLI tool with tests, written without an agent writing the code', 0),
      (s0, 'build', 'A 4-table database with queries I wrote myself', 1),
      (s0, 'build', 'A small REST API with PostgreSQL that starts with one docker compose up', 2),
      (s0, 'build', 'A plain-language write-up of how Face Attendance and the skin-cancer classifier work, line by line', 3),
      (s0, 'checkpoint', 'I wrote a 200+ line Python program with tests myself', 0),
      (s0, 'checkpoint', 'I designed a 4-table database and wrote its queries', 1),
      (s0, 'checkpoint', 'My project starts with one docker compose up', 2),
      (s0, 'checkpoint', 'I can explain my past ML projects without an agent', 3),
      (s0, 'checkpoint', 'Resume rebuilt for junior developer roles', 4),
      (s0, 'checkpoint', 'First interview completed', 5),
      (s0, 'checkpoint', 'First offer received', 6),
      -- Stage 1
      (s1, 'learn', 'Write code that others review; work with real databases and APIs', 0),
      (s1, 'learn', 'Git workflow, pull requests, deployment, working in a team', 1),
      (s1, 'learn', 'On the side: more SQL, testing, and Docker', 2),
      (s1, 'learn', 'Take any data or AI-related task your team has', 3),
      (s1, 'checkpoint', 'I have owned a small feature from start to finish', 0),
      (s1, 'checkpoint', 'I understand how my team deploys and monitors code', 1),
      (s1, 'checkpoint', 'I have taken on at least one data-related task', 2),
      (s1, 'checkpoint', 'I keep a record of what I shipped', 3),
      -- Stage 2
      (s2, 'learn', 'ETL pipelines, pandas, data quality checks', 0),
      (s2, 'learn', 'Airflow or a similar scheduler', 1),
      (s2, 'learn', 'Data warehouses and cloud storage', 2),
      (s2, 'learn', 'Schema design and SQL performance', 3),
      (s2, 'build', 'A scheduled pipeline that loads real data into PostgreSQL every day', 0),
      (s2, 'checkpoint', 'A pipeline I built runs on a schedule', 0),
      (s2, 'checkpoint', 'Someone depends on data I maintain', 1),
      (s2, 'checkpoint', 'I can explain every step of my pipeline', 2),
      (s2, 'checkpoint', 'I have moved into a data-facing role', 3),
      -- Stage 3
      (s3, 'learn', 'Probability, statistics, linear algebra, gradient descent', 0),
      (s3, 'learn', 'scikit-learn and evaluation metrics, then deep learning basics', 1),
      (s3, 'learn', 'Linear and logistic regression from scratch in NumPy', 2),
      (s3, 'learn', 'Revisit my vision and Khmer NLP projects: baselines, metrics, explainability', 3),
      (s3, 'build', 'Regression built from scratch in NumPy', 0),
      (s3, 'build', 'One model or AI feature shipped to real users', 1),
      (s3, 'checkpoint', 'I built regression from scratch', 0),
      (s3, 'checkpoint', 'I can explain how my own model was evaluated', 1),
      (s3, 'checkpoint', 'I shipped one model or AI feature to users', 2),
      (s3, 'checkpoint', 'I am on a team that works with AI', 3),
      -- Stage 4
      (s4, 'learn', 'Model serving with FastAPI, batching, latency', 0),
      (s4, 'learn', 'MLflow, reproducibility, GitHub Actions CI', 1),
      (s4, 'learn', 'Cloud deployment, monitoring, retraining', 2),
      (s4, 'learn', 'Pick one specialty: computer vision, Khmer/low-resource NLP, LLM apps, or data platforms', 3),
      (s4, 'build', 'One project end-to-end at a public URL: data, training, API, with a written case study', 0),
      (s4, 'checkpoint', 'End-to-end project is live at a public URL', 0),
      (s4, 'checkpoint', 'I have chosen my specialty', 1),
      (s4, 'checkpoint', 'I hold an ML engineer or data engineer role', 2),
      -- Stage 5
      (s5, 'learn', 'Senior or Staff ML or data engineer', 0),
      (s5, 'learn', 'Tech lead or engineering manager', 1),
      (s5, 'learn', 'Remote and international roles, much more open with experience', 2),
      (s5, 'learn', 'Founder building AI for Khmer-language and regional needs', 3),
      (s5, 'checkpoint', 'I have chosen my long-term direction', 0);
  END IF;

  -- Seed Workout only if empty
  IF (SELECT COUNT(*) FROM workout_days) = 0 THEN
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (0, 'sunday',    'Sunday — Long run',              'Anytime — full free day',               'Easy pace, longest run of the week.',
       '6 km, same easy pace as easy run, just longer. Builds endurance and stamina over time rather than speed.') RETURNING id INTO d_sun;
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (1, 'monday',    'Monday — Upper Body',            '3:00-5:00 PM',                          'Upper chest, shoulders, back, rear delts, biceps', '') RETURNING id INTO d_mon;
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (2, 'tuesday',   'Tuesday — Easy run',             '3:00-4:00 PM',                          'Conversational pace.',
       '4 km, slow, conversational pace. You should be able to talk in full sentences. Builds aerobic base and aids recovery.') RETURNING id INTO d_tue;
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (3, 'wednesday', 'Wednesday — Push',               '3:00-5:00 PM',                          'Chest, shoulders, triceps', '') RETURNING id INTO d_wed;
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (4, 'thursday',  'Thursday — Pull',                '3:00-5:00 PM',                          'Back, rear delts, biceps', '') RETURNING id INTO d_thu;
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (5, 'friday',    'Friday — Lower Body',            '3:00-5:00 PM',                          'Glutes, quads, hamstrings', '') RETURNING id INTO d_fri;
    INSERT INTO workout_days (day_of_week, slug, title, time_label, meta, note) VALUES
      (6, 'saturday',  'Saturday — Tempo / Interval run','Morning — before 12:15 (e.g. 8-9 AM)', 'Tempo or interval training.',
       '5 km. Tempo: comfortably hard, sustained pace you can hold ~20-40 min. Interval: 6 x 400 m hard with 90 s easy jog.') RETURNING id INTO d_sat;

    INSERT INTO workout_exercises (day_id, name, target_area, sets_reps, sort_order) VALUES
      -- Monday
      (d_mon, 'Incline Dumbbell Press',            'Upper chest',          '3 x 10-12',          0),
      (d_mon, 'Dumbbell Lateral Raise',            'Shoulders',            '3 x 12-15',          1),
      (d_mon, 'Cable Row or Dumbbell Row',         'Back thickness',       '3 x 10-12',          2),
      (d_mon, 'Face Pull',                         'Rear delts',           '3 x 15',             3),
      (d_mon, 'Barbell or Dumbbell Curl',          'Biceps',               '3 x 10-12',          4),
      -- Wednesday
      (d_wed, 'Barbell or Dumbbell Bench Press',   'Mid/overall chest',    '4 x 8-10',           0),
      (d_wed, 'Incline Dumbbell Press',            'Upper chest',          '3 x 10-12',          1),
      (d_wed, 'Seated Dumbbell Shoulder Press',    'Front/side shoulders', '3 x 8-10',           2),
      (d_wed, 'Dumbbell Lateral Raise',            'Side shoulders',       '3 x 12-15',          3),
      (d_wed, 'Cable Chest Fly',                   'Inner/mid chest',      '3 x 12-15',          4),
      (d_wed, 'Triceps Rope Pushdown',             'Triceps',              '3 x 12-15',          5),
      (d_wed, 'Overhead Dumbbell Triceps Extension','Triceps',             '2 x 12-15',          6),
      -- Thursday
      (d_thu, 'Lat Pulldown or Pull-ups',          'Back width',           '4 x 8-10',           0),
      (d_thu, 'Barbell or Dumbbell Row',           'Back thickness',       '4 x 8-10',           1),
      (d_thu, 'Seated Cable Row',                  'Mid-back',             '3 x 10-12',          2),
      (d_thu, 'Face Pull',                         'Rear delts',           '3 x 12-15',          3),
      (d_thu, 'Barbell Curl',                      'Biceps',               '3 x 10-12',          4),
      (d_thu, 'Hammer Curl',                       'Biceps + forearm',     '2 x 12-15',          5),
      -- Friday
      (d_fri, 'Barbell Hip Thrust',                'Glutes (primary)',     '4 x 10-12',          0),
      (d_fri, 'Bulgarian Split Squat',             'Glutes, quads',        '3 x 10-12 each leg', 1),
      (d_fri, 'Romanian Deadlift',                 'Hamstrings, glutes',   '3 x 8-10',           2),
      (d_fri, 'Cable Kickback',                    'Glutes isolated',      '3 x 12-15',          3);
  END IF;
END $$;

INSERT INTO workout_settings (key, value) VALUES
  ('gym_sub_paid_date', '2026-11-28'),
  ('gym_sub_months',    '4'),
  ('rest_duration_sec', '120')
ON CONFLICT (key) DO NOTHING;

-- 4. Half Marathon Roadmap (see supabase-hm.sql for standalone migration)
INSERT INTO trackers (slug, name, description, route, sort_order) VALUES
  ('half-marathon', 'Half Marathon Roadmap', '20-week Half Marathon (21.1 km) training plan', 'half-marathon.html', 3)
ON CONFLICT (slug) DO NOTHING;
