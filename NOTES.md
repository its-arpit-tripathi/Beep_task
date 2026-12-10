# Notes

- **What broke:** `normalize_city` checked `CITY_ALIASES` before lowercasing, `min_years` took `nums[-1]` (dropping `0-2 yrs` and `1-3 years`), and `dedupe` was case-sensitive and failed on `utm_*` tracking params.
- **What I changed:**
  - `jobfeed/feed.py`: fixed case-insensitive city alias lookup, `min(...)` in `min_years`, case-insensitive + URL-tracking-stripped `dedupe`, and added `search(jobs, city=None, role_contains=None, fresher_only=True)` sorted newest first.
  - `jobfeed/server.py`, `server.py`, `api/jobs.py`, `vercel.json`: built a FastAPI + Uvicorn backend exposing `GET /jobs?city=...&q=...` with CORS and serving `frontend/dist`.
  - `frontend/`: built a mobile-first React + Vite page with city dropdown/chips, role search, and `data/jobs.json` fallback for static hosts.
  - `tests/test_search_and_api.py`, `pyproject.toml`, `requirements.txt`: added search and FastAPI `TestClient` tests without modifying `tests/test_feed.py`.
- **What I threw away:** Replaced my initial raw `http.server` handler with FastAPI and replaced the single-file vanilla `index.html` with a React + Vite app.
