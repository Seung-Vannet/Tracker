# Personal Tracker Hub

A small collection of personal dashboards built with HTML, CSS, and JavaScript, with an optional FastAPI and SQLite server.

## Project layout

- `index.html` and the other HTML files are the hub and tracker pages.
- `assets/css/` and `assets/js/` contain shared and page-specific frontend styles and scripts. `tracker-nav.css` provides the shared navigation used by every tracker page except the hub.
- `backend/` contains the FastAPI app, SQLite helper, and seed data.
- `database/` contains SQLite and Supabase SQL schemas.

## Run locally

Install dependencies with `python -m pip install -r requirements.txt`, then run `uvicorn backend.app:app --reload --port 8000` from the project folder. Open [http://localhost:8000](http://localhost:8000).

The SQLite database is created as `tracker.db` in the project folder. The tracker pages use Supabase for their live data; configure the project URL and anon key in `assets/js/supabase-config.js` and apply the relevant SQL files from `database/` in the Supabase SQL editor.
