# Personal Tracker Hub — Architecture & Implementation Plan

## 1. Goal & Principles
- **Real DB, Zero Static UI Data:** Replace all hardcoded JS arrays (`P`, `schedule`) and `localStorage` state with a real SQLite database served via REST API.
- **Unified Dashboard (`index.html`):** Central hub displaying live summaries of all trackers (current Career Roadmap stage & progress; today's Workout & completion status) and built to plug in future trackers.
- **Keep Existing UI/UX:** Preserve the visual design and animations of `career-roadmap.html` (liquid timeline, sequential stage locking) and `workout.html` (timers, exercise checklines, mobile cards).

---

## 2. Tech Stack
- **Backend:** Python 3.13 + FastAPI + Uvicorn (serves both `/api/*` and static files).
- **Database:** SQLite (`tracker.db`) via `sqlite3` (zero external daemon, single-file persistence, clean SQL schema).
- **Frontend:** Vanilla HTML/CSS/JS using `fetch()` (no build step).

---

## 3. Database Schema (`schema.sql`)

### Core Registry (Extensible for Future Trackers)
- `trackers`: `id` PK, `slug` UNIQUE, `name`, `description`, `route`, `sort_order`, `is_active`

### Career Roadmap
- `roadmap_stages`: `id` PK, `stage_order` UNIQUE, `title`, `subtitle`, `goal`
- `roadmap_items`: `id` PK, `stage_id` FK -> `roadmap_stages(id)`, `kind` (`'learn'|'build'|'checkpoint'`), `content`, `sort_order`, `is_done` (0/1), `done_at`

### Workout
- `workout_days`: `id` PK, `day_of_week` (0=Sun..6=Sat) UNIQUE, `slug`, `title`, `time_label`, `meta`, `note`
- `workout_exercises`: `id` PK, `day_id` FK -> `workout_days(id)`, `name`, `target_area`, `sets_reps`, `sort_order`
- `workout_exercise_logs`: `id` PK, `exercise_id` FK -> `workout_exercises(id)`, `log_date` (YYYY-MM-DD), `is_done` (0/1), `done_at`, UNIQUE(`exercise_id`, `log_date`)
- `workout_sessions`: `id` PK, `session_date`, `started_at`, `ended_at`, `duration_ms`, `notes`
- `workout_settings`: `key` PK, `value` (e.g. `gym_sub_paid_date`, `gym_sub_months`, `rest_duration_sec`, `active_stopwatch`)

---

## 4. API Endpoints

### Dashboard
- `GET /api/dashboard`
  - Returns `trackers` list + aggregated summaries:
    - **career_roadmap:** `total_checkpoints`, `done_checkpoints`, `percent`, `current_stage` (`order`, `title`, `subtitle`, `stage_done`, `stage_total`)
    - **workout:** `today_date`, `today_day` (`slug`, `title`, `time_label`, `note`), `exercises` (with today's `is_done`), `done_count`, `total_count`, `subscription` (`paid_date`, `expires_at`, `days_passed`, `days_left`), `week_total_ms`

### Career Roadmap
- `GET /api/roadmap` — All stages with nested `learn`, `build`, `checkpoints`, computed `locked`/`done`/`now` flags, and overall stats.
- `PATCH /api/roadmap/items/{item_id}` — Toggle `is_done` (updates `done_at`), returns updated stage/overall progress.
- `POST /api/roadmap/items` / `DELETE /api/roadmap/items/{item_id}` — Add/remove items without editing HTML.

### Workout
- `GET /api/workout?date=YYYY-MM-DD` — Full 7-day schedule, exercise completion logs for `date` (defaults to today), current week's `workout_sessions`, and `workout_settings`.
- `PATCH /api/workout/exercises/{exercise_id}/log` — Body: `{ log_date, is_done }`. Upserts `workout_exercise_logs`.
- `POST /api/workout/sessions` — Save completed gym stopwatch session (`started_at`, `ended_at`, `duration_ms`).
- `PATCH /api/workout/settings` — Update settings (e.g. subscription date or active timer state).

---

## 5. Frontend Changes

### `index.html` + `index.css` (New)
- Dark minimalist hub matching portfolio (`SV.`) aesthetic.
- Fetches `GET /api/dashboard` on load.
- **Career Roadmap Card:** Shows current active stage ("Stage X: Title — Subtitle"), progress bar + `%` (`done / total` checkpoints), and link to `career-roadmap.html`.
- **Workout Card:** Shows today's workout title & time, today's exercise checklist summary (or run note on run days) with `done/total` badge, gym subscription days remaining, and link to `workout.html`.
- **Extensible Grid:** Iterates `trackers` so adding new trackers only requires a DB row + card renderer.

### `career-roadmap.html`
- Remove hardcoded `P` array and `localStorage` (`rm-checks`).
- Fetch `GET /api/roadmap` to render stages, items, and progress meter.
- On checkbox change, `PATCH /api/roadmap/items/{id}`, then run `upd(true)` + `liquid()` animation.

### `workout.html`
- Remove hardcoded `schedule` object, duplicate static HTML day-card rows, and `localStorage` for schedule/sessions/exercise progress.
- Fetch `GET /api/workout` to render all 7 day cards, today's date/subscription info, and `#week-grid` (add missing `#week-grid` markup in HTML).
- Persist exercise checkboxes via `PATCH /api/workout/exercises/{id}/log` and stopwatch sessions via `POST /api/workout/sessions`.
- Keep "Back to portfolio" / "Back to Dashboard" pointing to `index.html`.

---

## 6. Seed Data (`seed.py`)
- Idempotent script run on startup if DB is empty:
  - Inserts `career-roadmap` and `workout` into `trackers`.
  - Migrates all 6 stages + Learn/Build/Checkpoint items from current `career-roadmap.html`.
  - Migrates all 7 days + exercises/run notes from current `workout.html` `schedule` + `gym_sub_paid_date = 2026-07-09` (`4` months).

---

## 7. Implementation Phases
1. **Backend & DB:** Create `requirements.txt`, `schema.sql`, `db.py`, `seed.py`, `app.py` (FastAPI + static serving).
2. **API Verification:** Start server, verify `tracker.db` seeded and all `/api/*` endpoints return expected JSON.
3. **Dashboard (`index.html` / `index.css`):** Build hub UI wired to `GET /api/dashboard`.
4. **Career Roadmap Migration:** Wire `career-roadmap.html` to `/api/roadmap` (preserve animations/locking).
5. **Workout Migration:** Wire `workout.html` to `/api/workout` + add `#week-grid` + persist sessions/logs in DB.
6. **End-to-End Check:** Test checkbox persistence, stage unlocking, workout logging, stopwatch session saving, and dashboard sync across page reloads.
