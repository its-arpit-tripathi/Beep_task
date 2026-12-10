import { useEffect, useMemo, useRef, useState } from "react";
import { cleanUrl, formatDate, fresherFeed } from "./utils/feed";
import "./App.css";

export default function App() {
  const [allFresherJobs, setAllFresherJobs] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [mode, setMode] = useState("loading");
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [error, setError] = useState("");
  const searchRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 150);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      try {
        const res = await fetch("/jobs", { headers: { Accept: "application/json" } });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = await res.json();
          if (!cancelled) {
            setMode("api");
            setAllFresherJobs(data);
            setJobs(data);
          }
          return;
        }
      } catch {
        // Fall through to static data/jobs.json fallback.
      }

      try {
        const res = await fetch("./data/jobs.json");
        if (!res.ok) throw new Error("Failed to load data/jobs.json");
        const raw = await res.json();
        const cleaned = fresherFeed(raw);
        if (!cancelled) {
          setMode("static");
          setAllFresherJobs(cleaned);
          setJobs(cleaned);
        }
      } catch (err) {
        if (!cancelled) {
          setMode("error");
          setError(err instanceof Error ? err.message : "Could not load jobs feed.");
        }
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const cities = useMemo(
    () => [...new Set(allFresherJobs.map((j) => j.city))].sort(),
    [allFresherJobs]
  );

  useEffect(() => {
    if (mode === "loading" || mode === "error") return;
    let cancelled = false;

    async function runFilter() {
      if (mode === "api") {
        const params = new URLSearchParams();
        if (city) params.set("city", city);
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
        const qs = params.toString();
        try {
          const res = await fetch(qs ? `/jobs?${qs}` : "/jobs");
          if (res.ok) {
            const data = await res.json();
            if (!cancelled) setJobs(data);
            return;
          }
        } catch {
          // Fall back to client-side filtering on cached jobs.
        }
      }

      const qLower = debouncedQuery.trim().toLowerCase();
      const filtered = allFresherJobs.filter((job) => {
        if (city && job.city !== city) return false;
        if (qLower && !(job.title || "").toLowerCase().includes(qLower)) return false;
        return true;
      });
      if (!cancelled) setJobs(filtered);
    }

    runFilter();
    return () => {
      cancelled = true;
    };
  }, [mode, city, debouncedQuery, allFresherJobs]);

  const hasFilters = Boolean(city || query);

  function resetAll() {
    setCity("");
    setQuery("");
    setDebouncedQuery("");
  }

  const sourceLabel =
    mode === "api"
      ? "Live API (/jobs)"
      : mode === "static"
        ? "Static feed (data/jobs.json)"
        : mode === "error"
          ? "Error"
          : "Loading jobs…";

  const activeFilters = [city, debouncedQuery.trim() ? `"${debouncedQuery.trim()}"` : ""].filter(Boolean);

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <div className="brand-row">
            <div>
              <h1>Fresher Job Feed</h1>
              <p className="subtitle">Entry-level &amp; 0–1 yr roles, deduped &amp; sorted newest first</p>
            </div>
            <span className="count-badge">
              {mode === "loading" ? "Loading…" : mode === "error" ? "Error" : `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}`}
            </span>
          </div>

          <div className="controls">
            <div className="search-wrap">
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search role (e.g. analyst, intern, developer)…"
                aria-label="Search roles"
              />
              {query && (
                <button
                  className="clear-btn"
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setDebouncedQuery("");
                    searchRef.current?.focus();
                  }}
                >
                  &times;
                </button>
              )}
            </div>

            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Filter by city"
            >
              <option value="">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="chips" aria-label="Quick city filters">
            {["", ...cities].map((c) => (
              <button
                key={c || "__all__"}
                type="button"
                className={`chip ${city === c ? "active" : ""}`}
                onClick={() => setCity(c)}
              >
                {c || "All Cities"}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="container">
        <div className="meta-bar">
          <span>
            {mode === "loading" || mode === "error"
              ? error || sourceLabel
              : activeFilters.length
                ? `${sourceLabel} · Filtered by ${activeFilters.join(" · ")}`
                : `${sourceLabel} · Sorted newest first`}
          </span>
          {hasFilters && (
            <button className="reset-link" type="button" onClick={resetAll}>
              Reset filters
            </button>
          )}
        </div>

        {mode !== "loading" && mode !== "error" && jobs.length === 0 ? (
          <div className="empty-state">
            <p>No fresher jobs match your current filters.</p>
            <button type="button" onClick={resetAll}>
              Show all fresher jobs
            </button>
          </div>
        ) : (
          <section className="feed" aria-live="polite">
            {jobs.map((job) => (
              <article className="card" key={job.id || `${job.company}-${job.title}-${job.city}-${job.posted_on}`}>
                <div className="card-top">
                  <div>
                    <h2 className="role">{job.title}</h2>
                    <p className="company">{job.company}</p>
                  </div>
                  <span className="exp-pill">{job.experience}</span>
                </div>
                <div className="card-bottom">
                  <div className="tags">
                    <span className="city-pill">{job.city}</span>
                    <span>{formatDate(job.posted_on)}</span>
                  </div>
                  <a
                    className="apply-btn"
                    href={cleanUrl(job.url) || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Apply &rarr;
                  </a>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </>
  );
}

