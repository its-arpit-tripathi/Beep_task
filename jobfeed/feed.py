"""Tiny job feed for freshers. Read data/jobs.json, clean it, and filter it."""
import json
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

CITY_ALIASES = {"bangalore": "Bengaluru", "gurgaon": "Gurugram", "delhi": "New Delhi", "navi mumbai": "Mumbai"}
TRACKING_PARAMS = {"fbclid", "gclid", "mc_cid", "mc_eid", "ref", "trk"}

def load(path="data/jobs.json"):
    with open(path, encoding="utf-8") as f:
        return json.load(f)

def normalize_city(city):
    c = (city or "").strip().lower()
    return CITY_ALIASES.get(c, c.title())

def min_years(experience):
    """Smallest number of years a post accepts. 'Fresher'/'Internship' = 0."""
    e = (experience or "").lower()
    if "fresher" in e or "intern" in e:
        return 0
    nums = re.findall(r"\d+", e)
    return min(int(n) for n in nums) if nums else None

def is_fresher(job):
    """A post is for freshers if it accepts 0 or 1 years."""
    y = min_years(job.get("experience", ""))
    return y is not None and y <= 1

def _clean_url(url):
    if not url:
        return ""
    parts = urlsplit(url.strip())
    kept = [
        (k, v)
        for k, v in parse_qsl(parts.query, keep_blank_values=True)
        if not k.lower().startswith("utm_") and k.lower() not in TRACKING_PARAMS
    ]
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path, urlencode(kept), ""))

def dedupe(jobs):
    """Remove the same post listed twice (same company + title + city)."""
    seen, seen_urls, out = set(), set(), []
    for j in jobs:
        k = (
            (j.get("company") or "").strip().lower(),
            (j.get("title") or "").strip().lower(),
            normalize_city(j.get("city") or "").lower(),
        )
        u = _clean_url(j.get("url"))
        if k in seen or (u and u in seen_urls):
            continue
        seen.add(k)
        if u:
            seen_urls.add(u)
        out.append(j)
    return out

def fresher_feed(jobs):
    return [dict(j, city=normalize_city(j["city"])) for j in dedupe(jobs) if is_fresher(j)]

def search(jobs, city=None, role_contains=None, fresher_only=True):
    """Filter and sort jobs newest first by city, role keyword, and fresher eligibility."""
    if fresher_only:
        results = fresher_feed(jobs)
    else:
        results = [dict(j, city=normalize_city(j["city"])) for j in dedupe(jobs)]

    if city and str(city).strip():
        target_city = normalize_city(str(city)).lower()
        results = [j for j in results if j["city"].lower() == target_city]

    if role_contains and str(role_contains).strip():
        query = str(role_contains).strip().lower()
        results = [j for j in results if query in (j.get("title") or "").lower()]

    return sorted(results, key=lambda j: j.get("posted_on") or "", reverse=True)
