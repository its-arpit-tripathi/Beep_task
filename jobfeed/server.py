"""FastAPI HTTP server exposing GET /jobs and serving the React frontend."""
import os
from pathlib import Path

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import uvicorn

from jobfeed.feed import load, search

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT_DIR / "data" / "jobs.json"
DIST_DIR = ROOT_DIR / "frontend" / "dist"
DIST_INDEX = DIST_DIR / "index.html"

app = FastAPI(title="Fresher Job Feed API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

_JOBS_CACHE = None


def get_jobs():
    """Load and cache jobs from data/jobs.json."""
    global _JOBS_CACHE
    if _JOBS_CACHE is None:
        _JOBS_CACHE = load(DATA_PATH)
    return _JOBS_CACHE


@app.get("/jobs")
@app.get("/api/jobs")
def list_jobs(
    city: str | None = Query(default=None),
    q: str | None = Query(default=None),
    role_contains: str | None = Query(default=None),
    fresher_only: bool = Query(default=True),
):
    """Return cleaned jobs matching city/role filters, sorted newest first."""
    role_query = q if q is not None else role_contains
    return search(get_jobs(), city=city, role_contains=role_query, fresher_only=fresher_only)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
@app.get("/index.html")
def index():
    if DIST_INDEX.exists():
        return FileResponse(DIST_INDEX, media_type="text/html")
    return JSONResponse({"error": "Frontend build not found. Run: cd frontend && npm run build"}, status_code=404)


@app.get("/data/jobs.json")
def raw_jobs_json():
    if DATA_PATH.exists():
        return FileResponse(DATA_PATH, media_type="application/json")
    return JSONResponse({"error": "Dataset not found"}, status_code=404)


def main():
    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "0.0.0.0")
    uvicorn.run(app, host=host, port=port)


if __name__ == "__main__":
    main()
