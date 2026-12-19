"""Idempotent seed — runs only when tables are empty."""
from .db import get_con, init_db

# ─── Data ────────────────────────────────────────────────────────────────────

TRACKERS = [
    ("career-roadmap", "Career Roadmap", "IT student → ML / Data Engineer progression plan",  "career-roadmap.html", 1),
    ("workout",        "Workout",        "Hybrid 5-day running + weight-lifting routine",      "workout.html",        2),
]

STAGES = [
    # (order, title, subtitle, goal)
    (0, "Learn by hand and apply",  "Start here",    "Build real skills yourself, and apply while you learn."),
    (1, "Junior developer or analyst", "First job",  "Turn learning into experience. This job builds the gap."),
    (2, "Data-facing role",         "The bridge",    "Move closer to data: Data Engineer, Analytics Engineer, or a developer on a data-heavy team."),
    (3, "AI-facing work",           "The ML switch", "Join teams that ship models or AI features."),
    (4, "ML or data engineer",      "Target role",   "The title this plan is aimed at, backed by real experience."),
    (5, "Senior and beyond",        "Long term",     "The edge becomes judgment."),
]

# (stage_order, kind, content, sort_order)
ITEMS = [
    # Stage 0
    (0, "learn", "Python by hand: functions, data structures, OOP, files, errors, pytest (Harvard CS50P)", 0),
    (0, "learn", "SQL on PostgreSQL: joins, aggregations, CTEs, window functions, schema design (SQLBolt → pgexercises.com)", 1),
    (0, "learn", "Git and Linux command line, then Docker basics (Pro Git, Docker Get Started)", 2),
    (0, "learn", "Backend basics: HTTP, REST, JSON, official FastAPI tutorial", 3),
    (0, "learn", "Apply for: Junior Software/Backend Developer, Python Developer, Software Engineer Intern, Junior DevOps Intern, Junior Data Analyst. QA automation or technical support as backup.", 4),
    (0, "build", "A Python CLI tool with tests, written without an agent writing the code", 0),
    (0, "build", "A 4-table database with queries I wrote myself", 1),
    (0, "build", "A small REST API with PostgreSQL that starts with one docker compose up", 2),
    (0, "build", "A plain-language write-up of how Face Attendance and the skin-cancer classifier work, line by line", 3),
    (0, "checkpoint", "I wrote a 200+ line Python program with tests myself", 0),
    (0, "checkpoint", "I designed a 4-table database and wrote its queries", 1),
    (0, "checkpoint", "My project starts with one docker compose up", 2),
    (0, "checkpoint", "I can explain my past ML projects without an agent", 3),
    (0, "checkpoint", "Resume rebuilt for junior developer roles", 4),
    (0, "checkpoint", "First interview completed", 5),
    (0, "checkpoint", "First offer received", 6),
    # Stage 1
    (1, "learn", "Write code that others review; work with real databases and APIs", 0),
    (1, "learn", "Git workflow, pull requests, deployment, working in a team", 1),
    (1, "learn", "On the side: more SQL, testing, and Docker", 2),
    (1, "learn", "Take any data or AI-related task your team has", 3),
    (1, "checkpoint", "I have owned a small feature from start to finish", 0),
    (1, "checkpoint", "I understand how my team deploys and monitors code", 1),
    (1, "checkpoint", "I have taken on at least one data-related task", 2),
    (1, "checkpoint", "I keep a record of what I shipped", 3),
    # Stage 2
    (2, "learn", "ETL pipelines, pandas, data quality checks", 0),
    (2, "learn", "Airflow or a similar scheduler", 1),
    (2, "learn", "Data warehouses and cloud storage", 2),
    (2, "learn", "Schema design and SQL performance", 3),
    (2, "build", "A scheduled pipeline that loads real data into PostgreSQL every day", 0),
    (2, "checkpoint", "A pipeline I built runs on a schedule", 0),
    (2, "checkpoint", "Someone depends on data I maintain", 1),
    (2, "checkpoint", "I can explain every step of my pipeline", 2),
    (2, "checkpoint", "I have moved into a data-facing role", 3),
    # Stage 3
    (3, "learn", "Probability, statistics, linear algebra, gradient descent", 0),
    (3, "learn", "scikit-learn and evaluation metrics, then deep learning basics", 1),
    (3, "learn", "Linear and logistic regression from scratch in NumPy", 2),
    (3, "learn", "Revisit my vision and Khmer NLP projects: baselines, metrics, explainability", 3),
    (3, "build", "Regression built from scratch in NumPy", 0),
    (3, "build", "One model or AI feature shipped to real users", 1),
    (3, "checkpoint", "I built regression from scratch", 0),
    (3, "checkpoint", "I can explain how my own model was evaluated", 1),
    (3, "checkpoint", "I shipped one model or AI feature to users", 2),
    (3, "checkpoint", "I am on a team that works with AI", 3),
    # Stage 4
    (4, "learn", "Model serving with FastAPI, batching, latency", 0),
    (4, "learn", "MLflow, reproducibility, GitHub Actions CI", 1),
    (4, "learn", "Cloud deployment, monitoring, retraining", 2),
    (4, "learn", "Pick one specialty: computer vision, Khmer/low-resource NLP, LLM apps, or data platforms", 3),
    (4, "build", "One project end-to-end at a public URL: data, training, API, with a written case study", 0),
    (4, "checkpoint", "End-to-end project is live at a public URL", 0),
    (4, "checkpoint", "I have chosen my specialty", 1),
    (4, "checkpoint", "I hold an ML engineer or data engineer role", 2),
    # Stage 5
    (5, "learn", "Senior or Staff ML or data engineer", 0),
    (5, "learn", "Tech lead or engineering manager", 1),
    (5, "learn", "Remote and international roles, much more open with experience", 2),
    (5, "learn", "Founder building AI for Khmer-language and regional needs", 3),
    (5, "checkpoint", "I have chosen my long-term direction", 0),
]

WORKOUT_DAYS = [
    # (day_of_week, slug, title, time_label, meta, note)
    (0, "sunday",    "Sunday — Long run",             "Anytime — full free day", "Easy pace, longest run of the week.",
     "6 km, same easy pace as easy run, just longer. Builds endurance and stamina over time rather than speed."),
    (1, "monday",    "Monday — Upper Body",            "3:00–5:00 PM", "Upper chest, shoulders, back, rear delts, biceps", ""),
    (2, "tuesday",   "Tuesday — Easy run",             "3:00–4:00 PM", "Conversational pace.",
     "4 km, slow, conversational pace. You should be able to talk in full sentences. Builds aerobic base and aids recovery."),
    (3, "wednesday", "Wednesday — Push",               "3:00–5:00 PM", "Chest, shoulders, triceps", ""),
    (4, "thursday",  "Thursday — Pull",                "3:00–5:00 PM", "Back, rear delts, biceps", ""),
    (5, "friday",    "Friday — Lower Body",            "3:00–5:00 PM", "Glutes, quads, hamstrings", ""),
    (6, "saturday",  "Saturday — Tempo / Interval run","Morning — before 12:15 (e.g. 8–9 AM)", "Tempo or interval training.",
     "5 km. Tempo: comfortably hard, sustained pace you can hold ~20–40 min. Interval: 6 × 400 m hard with 90 s easy jog."),
]

# (day_slug, name, target_area, sets_reps, sort_order)
EXERCISES = [
    # Monday — Upper Body
    ("monday", "Incline Dumbbell Press",       "Upper chest",         "3 x 10-12", 0),
    ("monday", "Dumbbell Lateral Raise",        "Shoulders",           "3 x 12-15", 1),
    ("monday", "Cable Row or Dumbbell Row",     "Back thickness",      "3 x 10-12", 2),
    ("monday", "Face Pull",                     "Rear delts",          "3 x 15",    3),
    ("monday", "Barbell or Dumbbell Curl",      "Biceps",              "3 x 10-12", 4),
    # Wednesday — Push
    ("wednesday", "Barbell or Dumbbell Bench Press", "Mid/overall chest",    "4 x 8-10",  0),
    ("wednesday", "Incline Dumbbell Press",          "Upper chest",         "3 x 10-12", 1),
    ("wednesday", "Seated Dumbbell Shoulder Press",  "Front/side shoulders", "3 x 8-10",  2),
    ("wednesday", "Dumbbell Lateral Raise",          "Side shoulders",       "3 x 12-15", 3),
    ("wednesday", "Cable Chest Fly",                 "Inner/mid chest",      "3 x 12-15", 4),
    ("wednesday", "Triceps Rope Pushdown",           "Triceps",             "3 x 12-15", 5),
    ("wednesday", "Overhead Dumbbell Triceps Extension", "Triceps",         "2 x 12-15", 6),
    # Thursday — Pull
    ("thursday", "Lat Pulldown or Pull-ups",    "Back width",          "4 x 8-10",  0),
    ("thursday", "Barbell or Dumbbell Row",     "Back thickness",      "4 x 8-10",  1),
    ("thursday", "Seated Cable Row",            "Mid-back",            "3 x 10-12", 2),
    ("thursday", "Face Pull",                   "Rear delts",          "3 x 12-15", 3),
    ("thursday", "Barbell Curl",                "Biceps",              "3 x 10-12", 4),
    ("thursday", "Hammer Curl",                 "Biceps + forearm",    "2 x 12-15", 5),
    # Friday — Lower Body
    ("friday", "Barbell Hip Thrust",            "Glutes (primary)",    "4 x 10-12",          0),
    ("friday", "Bulgarian Split Squat",         "Glutes, quads",       "3 x 10-12 each leg", 1),
    ("friday", "Romanian Deadlift",             "Hamstrings, glutes",  "3 x 8-10",           2),
    ("friday", "Cable Kickback",                "Glutes isolated",     "3 x 12-15",          3),
]

SETTINGS = [
    ("gym_sub_paid_date",  "2026-07-09"),
    ("gym_sub_months",     "4"),
    ("rest_duration_sec",  "120"),
]


# ─── Seed ────────────────────────────────────────────────────────────────────

def seed():
    init_db()
    con = get_con()

    if con.execute("SELECT COUNT(*) FROM trackers").fetchone()[0]:
        return  # Already seeded

    # Trackers
    con.executemany(
        "INSERT OR IGNORE INTO trackers(slug,name,description,route,sort_order) VALUES(?,?,?,?,?)",
        TRACKERS
    )

    # Roadmap stages
    stage_id_map = {}
    for order, title, subtitle, goal in STAGES:
        cur = con.execute(
            "INSERT INTO roadmap_stages(stage_order,title,subtitle,goal) VALUES(?,?,?,?)",
            (order, title, subtitle, goal)
        )
        stage_id_map[order] = cur.lastrowid

    # Roadmap items
    con.executemany(
        "INSERT INTO roadmap_items(stage_id,kind,content,sort_order) VALUES(?,?,?,?)",
        [(stage_id_map[s], k, c, o) for s, k, c, o in ITEMS]
    )

    # Workout days
    day_id_map = {}
    for dow, slug, title, time_label, meta, note in WORKOUT_DAYS:
        cur = con.execute(
            "INSERT INTO workout_days(day_of_week,slug,title,time_label,meta,note) VALUES(?,?,?,?,?,?)",
            (dow, slug, title, time_label, meta, note)
        )
        day_id_map[slug] = cur.lastrowid

    # Exercises
    con.executemany(
        "INSERT INTO workout_exercises(day_id,name,target_area,sets_reps,sort_order) VALUES(?,?,?,?,?)",
        [(day_id_map[slug], name, target, sets, so) for slug, name, target, sets, so in EXERCISES]
    )

    # Settings
    con.executemany(
        "INSERT OR IGNORE INTO workout_settings(key,value) VALUES(?,?)",
        SETTINGS
    )

    con.commit()
    print("✓ Database seeded.")


if __name__ == "__main__":
    seed()
