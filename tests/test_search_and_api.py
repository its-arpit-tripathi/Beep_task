from fastapi.testclient import TestClient

from jobfeed.feed import fresher_feed, load, min_years, normalize_city, search
from jobfeed.server import app

client = TestClient(app)


def test_normalize_city_aliases_and_whitespace():
    assert normalize_city("  gurgaon ") == "Gurugram"
    assert normalize_city("DELHI") == "New Delhi"
    assert normalize_city("Navi Mumbai") == "Mumbai"
    assert normalize_city("hyderabad") == "Hyderabad"


def test_min_years_handles_ranges_and_keywords():
    assert min_years("0 to 1 year") == 0
    assert min_years("Freshers welcome") == 0
    assert min_years("Internship") == 0
    assert min_years("2+ years") == 2
    assert min_years("no experience listed") is None


def test_search_filters_and_sorts_newest_first():
    sample = [
        {
            "id": "1",
            "title": "Data Analyst",
            "company": "Acme",
            "city": "PUNE",
            "experience": "0-2 yrs",
            "posted_on": "2026-11-10",
            "url": "https://x/1",
        },
        {
            "id": "2",
            "title": "Senior Data Analyst",
            "company": "Beta",
            "city": "Pune",
            "experience": "5+ years",
            "posted_on": "2026-11-25",
            "url": "https://x/2",
        },
        {
            "id": "3",
            "title": "Junior Analyst",
            "company": "Gamma",
            "city": "Pune",
            "experience": "Fresher",
            "posted_on": "2026-11-20",
            "url": "https://x/3",
        },
        {
            "id": "4",
            "title": "Data Analyst",
            "company": "Delta",
            "city": "bangalore",
            "experience": "1-3 years",
            "posted_on": "2026-11-22",
            "url": "https://x/4",
        },
    ]

    pune_analysts = search(sample, city="pune", role_contains="analyst")
    assert [j["id"] for j in pune_analysts] == ["3", "1"]
    assert all(j["city"] == "Pune" for j in pune_analysts)

    blr_analysts = search(sample, city="Bengaluru", role_contains="analyst")
    assert [j["id"] for j in blr_analysts] == ["4"]
    assert blr_analysts[0]["city"] == "Bengaluru"

    all_pune = search(sample, city="Pune", role_contains="analyst", fresher_only=False)
    assert [j["id"] for j in all_pune] == ["2", "3", "1"]


def test_search_on_real_dataset():
    jobs = load("data/jobs.json")
    feed = fresher_feed(jobs)
    assert len(feed) > 0
    results = search(jobs, city="Pune", role_contains="analyst")
    assert len(results) > 0
    assert all(j["city"] == "Pune" for j in results)
    assert all("analyst" in j["title"].lower() for j in results)
    dates = [j["posted_on"] for j in results]
    assert dates == sorted(dates, reverse=True)


def test_http_get_jobs_endpoint():
    resp = client.get("/jobs?city=Pune&q=analyst", headers={"Origin": "https://example.com"})
    assert resp.status_code == 200
    assert "application/json" in resp.headers.get("content-type", "")
    assert resp.headers.get("access-control-allow-origin") == "*"
    data = resp.json()
    assert len(data) > 0
    assert all(j["city"] == "Pune" for j in data)
    assert all("analyst" in j["title"].lower() for j in data)
    dates = [j["posted_on"] for j in data]
    assert dates == sorted(dates, reverse=True)

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert health_resp.json() == {"status": "ok"}

    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert "text/html" in root_resp.headers.get("content-type", "")
    assert "Fresher Job Feed" in root_resp.text

    not_found_resp = client.get("/nonexistent")
    assert not_found_resp.status_code == 404


def test_query_jobs_fresher_only_flag():
    all_pune = client.get("/jobs?city=Pune&q=analyst&fresher_only=false").json()
    fresher_pune = client.get("/jobs?city=Pune&q=analyst").json()
    assert len(all_pune) >= len(fresher_pune)
