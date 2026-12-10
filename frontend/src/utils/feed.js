const CITY_ALIASES = {
  bangalore: "Bengaluru",
  gurgaon: "Gurugram",
  delhi: "New Delhi",
  "navi mumbai": "Mumbai",
};

const TRACKING_PARAMS = new Set(["fbclid", "gclid", "mc_cid", "mc_eid", "ref", "trk"]);

function toTitleCase(str) {
  return str.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
}

export function normalizeCity(city) {
  const c = (city || "").trim().toLowerCase();
  return CITY_ALIASES[c] || toTitleCase(c);
}

export function minYears(experience) {
  const e = (experience || "").toLowerCase();
  if (e.includes("fresher") || e.includes("intern")) return 0;
  const nums = e.match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  return Math.min(...nums.map((n) => Number(n)));
}

export function isFresher(job) {
  const y = minYears(job.experience);
  return y !== null && y <= 1;
}

export function cleanUrl(rawUrl) {
  if (!rawUrl) return "";
  try {
    const u = new URL(rawUrl.trim());
    for (const key of [...u.searchParams.keys()]) {
      if (key.toLowerCase().startsWith("utm_") || TRACKING_PARAMS.has(key.toLowerCase())) {
        u.searchParams.delete(key);
      }
    }
    u.hash = "";
    return u.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function dedupe(jobs) {
  const seen = new Set();
  const seenUrls = new Set();
  const out = [];
  for (const job of jobs) {
    const key = `${(job.company || "").trim().toLowerCase()}|${(job.title || "").trim().toLowerCase()}|${normalizeCity(job.city).toLowerCase()}`;
    const url = cleanUrl(job.url);
    if (seen.has(key) || (url && seenUrls.has(url))) continue;
    seen.add(key);
    if (url) seenUrls.add(url);
    out.push(job);
  }
  return out;
}

export function fresherFeed(jobs) {
  return dedupe(jobs)
    .filter(isFresher)
    .map((j) => ({ ...j, city: normalizeCity(j.city) }))
    .sort((a, b) => (b.posted_on || "").localeCompare(a.posted_on || ""));
}

export function formatDate(isoDate) {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

