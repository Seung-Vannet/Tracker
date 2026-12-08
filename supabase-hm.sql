-- ============================================================================
-- Half Marathon Roadmap — Supabase Migration & Seed
-- Paste into Supabase -> SQL Editor -> Run
-- ============================================================================

CREATE TABLE IF NOT EXISTS trackers (
  id          SERIAL PRIMARY KEY,
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  route       TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE trackers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_trackers" ON trackers;
CREATE POLICY "allow_all_trackers" ON trackers FOR ALL USING (true) WITH CHECK (true);

INSERT INTO trackers (slug, name, description, route, sort_order) VALUES
  ('half-marathon', 'Half Marathon Roadmap', '20-week Half Marathon (21.1 km) training plan', 'half-marathon.html', 3)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS hm_phases (
  id           SERIAL PRIMARY KEY,
  phase_number INTEGER UNIQUE NOT NULL,
  name         TEXT NOT NULL,
  weeks_label  TEXT NOT NULL,
  focus        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hm_weeks (
  id          SERIAL PRIMARY KEY,
  week_number INTEGER UNIQUE NOT NULL,
  phase_number INTEGER NOT NULL REFERENCES hm_phases(phase_number) ON DELETE CASCADE,
  total_km    NUMERIC(5,1) NOT NULL,
  is_cutback  INTEGER NOT NULL DEFAULT 0,
  is_taper    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS hm_runs (
  id           SERIAL PRIMARY KEY,
  week_id      INTEGER NOT NULL REFERENCES hm_weeks(id) ON DELETE CASCADE,
  day_label    TEXT NOT NULL,
  run_type     TEXT NOT NULL CHECK (run_type IN ('easy', 'tempo', 'long', 'race')),
  distance_km  NUMERIC(5,1) NOT NULL,
  label        TEXT NOT NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS hm_run_types (
  slug        TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS hm_rules (
  id         SERIAL PRIMARY KEY,
  content    TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE hm_phases    ENABLE ROW LEVEL SECURITY;
ALTER TABLE hm_weeks     ENABLE ROW LEVEL SECURITY;
ALTER TABLE hm_runs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE hm_run_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE hm_rules     ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['hm_phases', 'hm_weeks', 'hm_runs', 'hm_run_types', 'hm_rules']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON %I', t, t);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON %I FOR ALL USING (true) WITH CHECK (true)', t, t);
  END LOOP;
END $$;

INSERT INTO hm_run_types (slug, title, description, sort_order) VALUES
  ('easy',  'Easy run',  'Conversational pace. Full sentences possible. Should feel almost too easy.', 0),
  ('tempo', 'Tempo run', 'Comfortably hard. Short phrases only. Keep it short. Warm up and cool down easy.', 1),
  ('long',  'Long run',  'Easy pace, longer distance. Builds endurance. Walk breaks are fine.', 2),
  ('rest',  'Rest',      'No running. Recovery is part of training.', 3)
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  w_id INT;
BEGIN
  IF (SELECT COUNT(*) FROM hm_rules) = 0 THEN
    INSERT INTO hm_rules (content, sort_order) VALUES
      ('Same days, same time slot every week.', 0),
      ('Easy means easy. Most runs should be conversational pace.', 1),
      ('Bad day rule: 10-15 minutes instead of skipping.', 2),
      ('Missed a week? Repeat it. Don''t jump ahead.', 3),
      ('Pain that changes how you run (not just tired legs): stop and rest.', 4),
      ('Hydrate and eat enough. Running burns more than you think.', 5);
  END IF;

  IF (SELECT COUNT(*) FROM hm_phases) = 0 THEN
    INSERT INTO hm_phases (phase_number, name, weeks_label, focus) VALUES
      (1, 'Phase 1: Habit Mode',     '1-4',   'Build the routine. Easy pace only.'),
      (2, 'Phase 2: Base Building',  '5-8',   'Slowly extend the long run. Add 2 optional home strength sessions per week (Mon/Fri).'),
      (3, 'Phase 3: Build',          '9-16',  'Add one short tempo run (Thursday). Long run grows to 13km.'),
      (4, 'Phase 4: Peak and Taper', '17-20', 'Longest runs, then taper and race.');

    -- Helper inline inserts for all 20 weeks & 60 runs
    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (1, 1, 10, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',3,'3 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',4,'4 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (2, 1, 10, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',3,'3 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',4,'4 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (3, 1, 10, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',3,'3 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',4,'4 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (4, 1, 10, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',3,'3 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',4,'4 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (5, 2, 13, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',4,'4 km easy',0),(w_id,'Thu','easy',4,'4 km easy',1),(w_id,'Sun','long',5,'5 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (6, 2, 14, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',4,'4 km easy',0),(w_id,'Thu','easy',4,'4 km easy',1),(w_id,'Sun','long',6,'6 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (7, 2, 15, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',4,'4 km easy',0),(w_id,'Thu','easy',4,'4 km easy',1),(w_id,'Sun','long',7,'7 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (8, 2, 11, 1, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',3,'3 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',5,'5 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (9, 3, 17, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',4,'4 km tempo',1),(w_id,'Sun','long',8,'8 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (10, 3, 18, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',4,'4 km tempo',1),(w_id,'Sun','long',9,'9 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (11, 3, 20, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',5,'5 km tempo',1),(w_id,'Sun','long',10,'10 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (12, 3, 14, 1, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',4,'4 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',7,'7 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (13, 3, 21, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',5,'5 km tempo',1),(w_id,'Sun','long',11,'11 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (14, 3, 22, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',5,'5 km tempo',1),(w_id,'Sun','long',12,'12 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (15, 3, 23, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',5,'5 km tempo',1),(w_id,'Sun','long',13,'13 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (16, 3, 17, 1, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',4,'4 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',10,'10 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (17, 4, 25, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',5,'5 km tempo',1),(w_id,'Sun','long',15,'15 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (18, 4, 26, 0, 0) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',5,'5 km easy',0),(w_id,'Thu','tempo',4,'4 km tempo',1),(w_id,'Sun','long',17,'17 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (19, 4, 19, 0, 1) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',4,'4 km easy',0),(w_id,'Thu','easy',3,'3 km easy',1),(w_id,'Sun','long',12,'12 km long',2);

    INSERT INTO hm_weeks (week_number, phase_number, total_km, is_cutback, is_taper) VALUES (20, 4, 27, 0, 1) RETURNING id INTO w_id;
    INSERT INTO hm_runs (week_id, day_label, run_type, distance_km, label, sort_order) VALUES (w_id,'Tue','easy',3,'3 km easy',0),(w_id,'Thu','easy',3,'3 km easy + 4 short strides',1),(w_id,'Sun','race',21.1,'RACE 21.1 km',2);
  END IF;
END $$;
