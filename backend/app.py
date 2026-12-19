"""
FastAPI backend — serves /api/* and static files.
Run: uvicorn backend.app:app --reload --port 8000
"""
from __future__ import annotations

import os
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .db import get_con, init_db
from .seed import seed

# ── Bootstrap ────────────────────────────────────────────────────────────────
seed()

app = FastAPI(title="Personal Tracker Hub")

PROJECT_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = PROJECT_DIR


# ── Helpers ──────────────────────────────────────────────────────────────────

def rows(sql: str, params: tuple = ()) -> list[dict]:
    return [dict(r) for r in get_con().execute(sql, params).fetchall()]


def row(sql: str, params: tuple = ()) -> dict | None:
    r = get_con().execute(sql, params).fetchone()
    return dict(r) if r else None


def _roadmap_data() -> dict:
    stages = rows("SELECT * FROM roadmap_stages ORDER BY stage_order")
    items  = rows("SELECT * FROM roadmap_items ORDER BY stage_id, sort_order")

    by_stage: dict[int, dict] = {}
    for s in stages:
        by_stage[s["id"]] = {**s, "learn": [], "build": [], "checkpoints": []}
    for it in items:
        sid = it["stage_id"]
        kind_map = {"learn": "learn", "build": "build", "checkpoint": "checkpoints"}
        by_stage[sid][kind_map[it["kind"]]].append(it)

    stage_list = list(by_stage.values())

    # Sequential locking
    prev_done = True
    cur_idx   = -1
    for i, s in enumerate(stage_list):
        chk = s["checkpoints"]
        done = all(c["is_done"] for c in chk) if chk else False
        locked = not prev_done
        s["locked"] = locked
        s["done"]   = done and not locked
        s["now"]    = not locked and not done and cur_idx < 0
        if s["now"]:
            cur_idx = i
        prev_done = prev_done and done

    # Overall stats
    all_chk  = [c for s in stage_list for c in s["checkpoints"]]
    total    = len(all_chk)
    done_cnt = sum(1 for c in all_chk if c["is_done"])

    current = next((s for s in stage_list if s["now"]), stage_list[-1])
    chk_in_stage = current["checkpoints"]
    return {
        "stages":           stage_list,
        "total_checkpoints": total,
        "done_checkpoints":  done_cnt,
        "percent":          round(done_cnt / total * 100) if total else 0,
        "current_stage": {
            "order":       current["stage_order"],
            "title":       current["title"],
            "subtitle":    current["subtitle"],
            "stage_done":  sum(1 for c in chk_in_stage if c["is_done"]),
            "stage_total": len(chk_in_stage),
        },
    }


def _subscription_info(con) -> dict:
    settings = {r["key"]: r["value"] for r in con.execute("SELECT key,value FROM workout_settings").fetchall()}
    paid_str = settings.get("gym_sub_paid_date", "2026-07-09")
    months   = int(settings.get("gym_sub_months", "4"))
    paid     = date.fromisoformat(paid_str)
    # Add months (approximate)
    exp_month = paid.month + months
    exp_year  = paid.year + (exp_month - 1) // 12
    exp_month = (exp_month - 1) % 12 + 1
    expires   = paid.replace(year=exp_year, month=exp_month)
    today     = date.today()
    days_passed = max(0, (today - paid).days)
    days_left   = max(0, (expires - today).days)
    return {
        "paid_date":   paid_str,
        "expires_at":  expires.isoformat(),
        "days_passed": days_passed,
        "days_left":   days_left,
    }


def _workout_data(for_date: str | None = None) -> dict:
    con = get_con()
    d   = for_date or date.today().isoformat()
    dow = date.fromisoformat(d).weekday()  # Mon=0…Sun=6 → remap to Sun=0
    dow_sun0 = (dow + 1) % 7

    all_days = rows("SELECT * FROM workout_days ORDER BY day_of_week")
    day_map  = {wd["id"]: wd for wd in all_days}

    all_exs  = rows("SELECT * FROM workout_exercises ORDER BY day_id, sort_order")
    ex_ids   = [e["id"] for e in all_exs]

    # Logs for the requested date
    logs = {}
    if ex_ids:
        placeholders = ",".join("?" * len(ex_ids))
        log_rows = rows(
            f"SELECT * FROM workout_exercise_logs WHERE log_date=? AND exercise_id IN ({placeholders})",
            (d, *ex_ids)
        )
        logs = {lr["exercise_id"]: lr for lr in log_rows}

    # Build 7-day schedule
    schedule = []
    for wd in all_days:
        exs = [e for e in all_exs if e["day_id"] == wd["id"]]
        for e in exs:
            lg = logs.get(e["id"])
            e["is_done"]  = lg["is_done"]  if lg else 0
            e["done_at"]  = lg["done_at"]  if lg else None
        schedule.append({**wd, "exercises": exs})

    # Today's day card
    today_card = next((s for s in schedule if s["day_of_week"] == dow_sun0), None)
    done_count  = sum(1 for e in (today_card["exercises"] if today_card else []) if e["is_done"])
    total_count = len(today_card["exercises"]) if today_card else 0

    # Week sessions (Mon–Sun of the requested date)
    dt     = date.fromisoformat(d)
    week_start = dt - timedelta(days=(dt.weekday() + 1) % 7)  # Sunday
    week_end   = week_start + timedelta(days=6)
    sessions = rows(
        "SELECT * FROM workout_sessions WHERE session_date BETWEEN ? AND ? ORDER BY session_date",
        (week_start.isoformat(), week_end.isoformat())
    )
    week_total_ms = sum(s["duration_ms"] for s in sessions)

    settings_rows = rows("SELECT * FROM workout_settings")
    settings = {r["key"]: r["value"] for r in settings_rows}

    return {
        "date":        d,
        "schedule":    schedule,
        "today_day":   today_card,
        "done_count":  done_count,
        "total_count": total_count,
        "sessions":    sessions,
        "week_total_ms": week_total_ms,
        "subscription": _subscription_info(con),
        "settings":    settings,
    }


# ── Dashboard ─────────────────────────────────────────────────────────────────

@app.get("/api/dashboard")
def dashboard():
    rm  = _roadmap_data()
    wo  = _workout_data()
    trackers = rows("SELECT * FROM trackers WHERE is_active=1 ORDER BY sort_order")
    return {
        "trackers":      trackers,
        "career_roadmap": {
            "total_checkpoints": rm["total_checkpoints"],
            "done_checkpoints":  rm["done_checkpoints"],
            "percent":           rm["percent"],
            "current_stage":     rm["current_stage"],
        },
        "workout": {
            "today_date":    wo["date"],
            "today_day":     wo["today_day"],
            "done_count":    wo["done_count"],
            "total_count":   wo["total_count"],
            "week_total_ms": wo["week_total_ms"],
            "subscription":  wo["subscription"],
        },
    }


# ── Career Roadmap ────────────────────────────────────────────────────────────

@app.get("/api/roadmap")
def get_roadmap():
    return _roadmap_data()


class ItemPatch(BaseModel):
    is_done: int


@app.patch("/api/roadmap/items/{item_id}")
def patch_roadmap_item(item_id: int, body: ItemPatch):
    con = get_con()
    done_at = datetime.utcnow().isoformat() if body.is_done else None
    con.execute(
        "UPDATE roadmap_items SET is_done=?, done_at=? WHERE id=?",
        (body.is_done, done_at, item_id)
    )
    con.commit()
    return _roadmap_data()


class ItemCreate(BaseModel):
    stage_id:   int
    kind:       str
    content:    str
    sort_order: int = 0


@app.post("/api/roadmap/items", status_code=201)
def create_roadmap_item(body: ItemCreate):
    con = get_con()
    cur = con.execute(
        "INSERT INTO roadmap_items(stage_id,kind,content,sort_order) VALUES(?,?,?,?)",
        (body.stage_id, body.kind, body.content, body.sort_order)
    )
    con.commit()
    return {"id": cur.lastrowid}


@app.delete("/api/roadmap/items/{item_id}", status_code=204)
def delete_roadmap_item(item_id: int):
    get_con().execute("DELETE FROM roadmap_items WHERE id=?", (item_id,))
    get_con().commit()


# ── Workout ───────────────────────────────────────────────────────────────────

@app.get("/api/workout")
def get_workout(date: str | None = None):
    return _workout_data(date)


class ExerciseLogPatch(BaseModel):
    log_date: str
    is_done:  int


@app.patch("/api/workout/exercises/{exercise_id}/log")
def patch_exercise_log(exercise_id: int, body: ExerciseLogPatch):
    con = get_con()
    done_at = datetime.utcnow().isoformat() if body.is_done else None
    con.execute(
        """INSERT INTO workout_exercise_logs(exercise_id,log_date,is_done,done_at)
           VALUES(?,?,?,?)
           ON CONFLICT(exercise_id,log_date) DO UPDATE SET is_done=excluded.is_done, done_at=excluded.done_at""",
        (exercise_id, body.log_date, body.is_done, done_at)
    )
    con.commit()
    return {"ok": True}


class SessionCreate(BaseModel):
    session_date: str
    started_at:   str
    ended_at:     str
    duration_ms:  int
    notes:        str = ""


@app.post("/api/workout/sessions", status_code=201)
def create_session(body: SessionCreate):
    con = get_con()
    cur = con.execute(
        "INSERT INTO workout_sessions(session_date,started_at,ended_at,duration_ms,notes) VALUES(?,?,?,?,?)",
        (body.session_date, body.started_at, body.ended_at, body.duration_ms, body.notes)
    )
    con.commit()
    return {"id": cur.lastrowid}


class SettingsPatch(BaseModel):
    updates: dict[str, str]


@app.patch("/api/workout/settings")
def patch_settings(body: SettingsPatch):
    con = get_con()
    con.executemany(
        "INSERT OR REPLACE INTO workout_settings(key,value) VALUES(?,?)",
        list(body.updates.items())
    )
    con.commit()
    return {"ok": True}


# ── Static files ─────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return FileResponse(str(STATIC_DIR / "index.html"))

app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")
