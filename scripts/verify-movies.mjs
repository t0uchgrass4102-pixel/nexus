#!/usr/bin/env node
// Verify every film in catalog.json movies.curated against the live Internet Archive.
// Usage: node scripts/verify-movies.mjs
// It prints pass/fail per film and exits non-zero when any film fails.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.join(here, "..", "catalog.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const films = (catalog.movies && Array.isArray(catalog.movies.curated)) ? catalog.movies.curated : [];

const LICENSE_RULES = [
  /publicdomain/i,
  /creativecommons\.org\/licenses\/by\//i,
  /creativecommons\.org\/licenses\/by-sa\//i,
  /creativecommons\.org\/licenses\/by-nd\//i
];
const licenseOk = (value) => LICENSE_RULES.some((rule) => rule.test(String(value || "")));

const SHORTS = new Set(["BigBuckBunny_124", "Sintel", "Tears-of-Steel", "CosmosLaundromatFirstCycle", "spring_blenderopenmovie"]);

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "NexusMovieVerify/1.0" } });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

let failed = 0;
for (const film of films) {
  const id = film.archiveId;
  try {
    const md = await getJson("https://archive.org/metadata/" + encodeURIComponent(id));
    const meta = md.metadata || {};
    const license = String(meta.licenseurl || "");
    const files = (md.files || []).filter((f) => f && /\.mp4$/i.test(String(f.name || "")) && Number(f.size) > 1000000 && !/\.ia\.mp4$/i.test(String(f.name)));
    files.sort((a, b) => Number(b.size) - Number(a.size));
    const file = files[0];
    const minutes = Math.round((Number(file && file.length) || 0) / 60);
    const problems = [];
    if (!licenseOk(license)) problems.push("license " + (license || "missing"));
    if (!file) problems.push("no mp4 over 1 MB");
    if (!SHORTS.has(id) && minutes && minutes < 20) problems.push("too short (" + minutes + " min)");
    if (/brrip|hdrip|\bcam\b|full movie/i.test(String(film.title || ""))) problems.push("looks like a reupload title");
    if (problems.length) {
      failed += 1;
      console.log("FAIL " + id + " — " + problems.join("; "));
    } else {
      console.log("PASS " + id + " — " + (film.title || "") + " (" + (film.year || "?") + "), " + minutes + " min, " + Math.round(Number(file.size) / 1048576) + " MB, " + license);
    }
  } catch (err) {
    failed += 1;
    console.log("FAIL " + id + " — " + (err && err.message ? err.message : err));
  }
}
console.log(films.length + " films checked, " + failed + " failed.");
process.exit(failed ? 1 : 0);
