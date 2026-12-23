/**
 * Nexus — Cloudflare Worker (single ES module, free-tier friendly).
 *
 * Bindings (all optional except the defaults in wrangler.toml):
 *   PORTAL_KV  — optional free Workers KV namespace for blacklist/whitelist/overrides,
 *                broadcast state, usage counters, presence and the daily health snapshot.
 *   AI         — optional free Workers AI binding (text + vision fallback).
 *
 * Secrets / vars:
 *   ADMIN_EMAILS    comma-separated Dev emails. These emails skip the access code and
 *                   are the only accounts with Admin / Dev Tools.
 *   ADMIN_DEV_CODE  optional HMAC fallback when TOKEN_SECRET is not set
 *   TOKEN_SECRET    preferred HMAC-SHA256 signing secret (set with `wrangler secret put`)
 */

import catalog from "./catalog.json";

/* Dev emails are built in so dashboard deployments need no secret setup.
   Only these emails skip the access code and receive Admin / Dev Tools. */
const BUILTIN_ADMIN_EMAILS = [
  "mymythosss@gmail.com",
  "rb386401@princetonisd.net",
  "sj320624@princetonisd.net",
  "t0uchgrass.4102@gmail.com"
];

const VERSION = "2.1.5";
const NEXUS_REPO = "t0uchgrass4102-pixel/nexus";
const NEXUS_BRANCH = "main";
const STATIC_FILES = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", type: "text/html; charset=utf-8" },
  "/styles.css": { file: "styles.css", type: "text/css; charset=utf-8" },
  "/app.js": { file: "app.js", type: "application/javascript; charset=utf-8" },
  "/arcade.js": { file: "arcade.js", type: "application/javascript; charset=utf-8" },
  "/sw.js": { file: "sw.js", type: "application/javascript; charset=utf-8" },
  "/manifest.webmanifest": { file: "manifest.webmanifest", type: "application/manifest+json; charset=utf-8" },
  "/icons/icon.svg": { file: "icons/icon.svg", type: "image/svg+xml" },
  "/catalog.json": { file: "catalog.json", type: "application/json; charset=utf-8" },
  "/worker.js": { file: "worker.js", type: "text/plain; charset=utf-8" },
  "/README.md": { file: "README.md", type: "text/plain; charset=utf-8" }
};
const DEFAULT_ADMIN_EMAIL = "t0uchgrass.4102@gmail.com";
const DEFAULT_ADMIN_CODE = "nexus-admin";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const B_SESSION_TTL_SECONDS = 10 * 365 * 24 * 60 * 60;
const C_DAY_TIMEZONE = "America/Chicago";
const PROXY_TOKEN_TTL_SECONDS = 12 * 60 * 60;
const MAX_JSON_BYTES = 5 * 1024 * 1024;
const MAX_REWRITE_BYTES = 1_500_000;
const MAX_CSS_BYTES = 450_000;
const PROXY_CACHE_PATH = "/api/proxy-cache/";
const PROXY_BODY_LIMIT = 512 * 1024;
const PROXY_UPSTREAM_TIMEOUT_MS = 20000;
const PROXY_MAX_REDIRECTS = 5;
const PROXY_BACKUP_TIMEOUT_MS = 8000;
const SEARCH_CACHE_PREFIX = "/api/search-cache/";
const AD_BLOCK_SCRIPT_URL = "data:text/javascript,";
const AD_BLOCK_IMAGE_URL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const AD_BLOCK_HOSTS = [
  "doubleclick.net", "googlesyndication.com", "googleadservices.com", "google-analytics.com",
  "googletagmanager.com", "googletagservices.com", "adservice.google.com", "taboola.com",
  "outbrain.com", "criteo.com", "criteo.net", "scorecardresearch.com", "quantserve.com",
  "facebook.net", "connect.facebook.net", "hotjar.com", "clarity.ms", "adsrvr.org",
  "pubmatic.com", "rubiconproject.com", "casalemedia.com", "openx.net", "amazon-adsystem.com",
  "googlesyndication.cn", "adnxs.com", "adsafeprotected.com", "moatads.com", "yieldmo.com", "2mdn.net"
];
const AD_BLOCK_CSS = `[id^="google_ads"], [id*="google_ads"], [id^="div-gpt-ad"], [class*="adsbygoogle"], [id*="taboola"], [class*="taboola"], [id*="outbrain"], [class*="outbrain"], iframe[src*="doubleclick"], iframe[src*="googlesyndication"], iframe[src*="adservice"], iframe[src*="adsrvr"], iframe[src*="amazon-adsystem"], [aria-label="Advertisement"], .ad-slot, .ad-banner, .ad-container, .ads-container { display: none !important; }`;
const SEARCH_TRACKING_PARAMS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "utm_name",
  "fbclid", "gclid", "msclkid", "mc_cid", "mc_eid", "yclid"
]);
const HEALTH_TTL_SECONDS = 2 * 24 * 60 * 60;
const PRESENCE_ONLINE_MS = 80_000;
const PRESENCE_IDLE_MS = 5 * 60 * 1000;
const PRESENCE_KV_TTL_SECONDS = 900;
const PRESENCE_KV_WRITE_INTERVAL_MS = 5 * 60 * 1000;
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const mem = globalThis.__PORTAL_HUB_MEM || (globalThis.__PORTAL_HUB_MEM = {
  blacklist: new Set(),
  whitelist: new Set(),
  guests: new Set(),
  overrides: new Map(),
  usedCodes: new Map(),
  usage: new Map(),
  presence: new Map(),
  lastKvPresenceWrite: new Map(),
  tiktokCookies: null,
  calls: new Map(),
  activity: [],
  broadcast: null,
  whitelistMode: false,
  health: null,
  metrics: { total: 0, errors: 0, startedAt: Date.now(), routes: new Map() }
});

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Portal-LLM7, X-Portal-HF, X-Portal-Pollinations, X-Portal-Gemini, X-Portal-Freebuff",
  "Access-Control-Max-Age": "86400"
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

function baseHeaders(extra = {}) {
  return { ...CORS_HEADERS, ...SECURITY_HEADERS, ...extra };
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: baseHeaders({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra })
  });
}

function textResponse(text, status = 200, contentType = "text/plain; charset=utf-8", extra = {}) {
  return new Response(text, {
    status,
    headers: baseHeaders({ "Content-Type": contentType, "Cache-Control": "no-store", ...extra })
  });
}

function errorJson(message, status = 400, code = "BAD_REQUEST", extra = {}) {
  return json({ ok: false, error: message, code, ...extra }, status);
}

function nowMs() { return Date.now(); }
function isoDay(ms = Date.now()) { return new Date(ms).toISOString().slice(0, 10); }
function nextUtcMidnight(ms = Date.now()) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}
function clampString(value, max = 400) {
  return String(value == null ? "" : value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max);
}
function normalizeEmail(value) { return String(value || "").trim().toLowerCase().slice(0, 254); }
function canonicalEmail(value) {
  const e = normalizeEmail(value);
  const at = e.indexOf("@");
  if (at < 1) return e;
  let local = e.slice(0, at);
  let domain = e.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.split("+")[0].replace(/\./g, "");
  return `${local}@${domain}`;
}
function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254; }
function safeJsonParse(value, fallback = null) { try { return JSON.parse(value); } catch { return fallback; } }
function hostOf(url) { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } }

/* ---------- Cloudflare env helpers ---------- */

function kv(env) {
  return env && env.PORTAL_KV && typeof env.PORTAL_KV.get === "function" ? env.PORTAL_KV : null;
}

function adminEmailSet(env) {
  const list = String(env && env.ADMIN_EMAILS || "")
    .split(",").map(s => normalizeEmail(s)).filter(Boolean);
  return new Set([...BUILTIN_ADMIN_EMAILS, ...list, DEFAULT_ADMIN_EMAIL].map(normalizeEmail).filter(Boolean));
}
function adminDevCode(env) {
  return String(env && env.ADMIN_DEV_CODE || DEFAULT_ADMIN_CODE).trim();
}
function resolveAdminEmail(env, email) {
  const wanted = canonicalEmail(email);
  if (!wanted) return null;
  for (const owner of adminEmailSet(env)) {
    if (canonicalEmail(owner) === wanted) return owner;
  }
  return null;
}
function isAdminEmail(env, email) { return Boolean(resolveAdminEmail(env, email)); }
function isSetupMode(env) {
  const list = [...adminEmailSet(env)];
  return list.length === 1 && list[0] === DEFAULT_ADMIN_EMAIL;
}
function tokenSecret(env) {
  return String(env && env.TOKEN_SECRET || `${adminDevCode(env)}:${(env && env.TOKEN_FALLBACK) || "portal-hub-local-fallback"}`);
}
function tierDefinition(tier) {
  const key = tier === "admin" ? "admin" : (tier === "guest" ? "guest" : String(tier || "F").toUpperCase());
  const found = catalog.tiers && catalog.tiers[key];
  if (found) return found;
  // Guest is as good as B-Tier: unlimited AI, proxies, and launches (no daily caps).
  if (tier === "guest") return { label: "Guest", aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false };
  return { label: key, aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false };
}
function normalizeTier(value) {
  return value === "admin" ? "admin" : (["B", "C", "F"].includes(String(value).toUpperCase()) ? String(value).toUpperCase() : null);
}

/* ---------- Crypto: HMAC-SHA256, session + proxy + access tokens ---------- */

function b64url(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function b64urlDecode(value) {
  const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "===".slice((normalized.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
function randomBase62(length = 16) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = "";
  for (let i = 0; i < length; i++) out += BASE62[bytes[i] % BASE62.length];
  return out;
}
function randomId(prefix = "") { return `${prefix}${crypto.randomUUID()}`; }
function timingSafeEqual(a, b) {
  const left = String(a), right = String(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}
async function hmacBytes(secret, data) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(String(data))));
}
async function hmacB64(secret, data) { return b64url(await hmacBytes(secret, data)); }

async function signSessionToken(env, email, tier, expSeconds, options = {}) {
  const now = Math.floor(Date.now() / 1000);
  const exp = Number.isFinite(Number(expSeconds)) && Number(expSeconds) > now ? Math.floor(Number(expSeconds)) : now + SESSION_TTL_SECONDS;
  const payload = {
    v: 1, scope: "session", sub: normalizeEmail(email), tier,
    iat: now, exp, jti: randomBase62(18)
  };
  if (options.guestMode) payload.guestMode = true;
  const body = b64url(encoder.encode(JSON.stringify(payload)));
  const sig = await hmacB64(tokenSecret(env), `session.${body}`);
  return `PH1.${body}.${sig}`;
}

async function signProxyToken(env, email, tier) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    v: 1, scope: "proxy", sub: normalizeEmail(email), tier,
    iat: now, exp: now + PROXY_TOKEN_TTL_SECONDS, jti: randomBase62(10)
  };
  const body = b64url(encoder.encode(JSON.stringify(payload)));
  const sig = await hmacB64(tokenSecret(env), `proxy.${body}`);
  return `PH1.${body}.${sig}`;
}

async function verifySignedToken(env, token, expectedScope) {
  try {
    const parts = String(token || "").trim().split(".");
    if (parts.length !== 3 || parts[0] !== "PH1") return null;
    const expected = await hmacB64(tokenSecret(env), `${expectedScope}.${parts[1]}`);
    if (!timingSafeEqual(expected, parts[2])) return null;
    const payload = safeJsonParse(decoder.decode(b64urlDecode(parts[1])), null);
    if (!payload || payload.v !== 1 || payload.scope !== expectedScope) return null;
    if (!payload.sub || !payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (!["admin", "dev", "B", "C", "F", "guest"].includes(payload.tier)) return null;
    return payload;
  } catch {
    return null;
  }
}

async function signAccessCode(env, tier, expSeconds, nonce, singleUse) {
  const expPart = expSeconds ? Math.floor(expSeconds).toString(36) : "0";
  const flagPart = singleUse ? "1" : "0";
  const data = `access.${tier}.${expPart}.${nonce}.${flagPart}`;
  const sig = (await hmacB64(tokenSecret(env), data)).slice(0, 16);
  return `PH1.${tier}.${expPart}.${nonce}.${flagPart}.${sig}`;
}

const EASY_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function normalizeEasyCode(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function newEasyCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let out = "";
  for (let i = 0; i < 8; i++) out += EASY_CODE_ALPHABET[bytes[i] % EASY_CODE_ALPHABET.length];
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}
function easyCodeExpiry(expSeconds) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (!expSeconds || expSeconds <= nowSec) return null;
  return { expirationTtl: Math.max(60, Math.min(3650 * 24 * 3600, expSeconds - nowSec + 300)) };
}
async function verifyAccessCode(env, code) {
  const raw = String(code || "").trim();
  if (!raw) return { ok: false, error: "Enter an access code first." };
  const compact = normalizeEasyCode(raw);
  if (!raw.includes(".") && compact.length >= 6 && compact.length <= 12 && /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/.test(compact)) {
    const stored = await kvGetJson(env, `code:${compact}`);
    if (stored) {
      const tier = ["B", "C", "F"].includes(stored.tier) ? stored.tier : "";
      if (!tier) return { ok: false, error: "That access code is not valid." };
      const expSeconds = Number(stored.expSeconds) > 0 ? Math.floor(Number(stored.expSeconds)) : 0;
      if (expSeconds && expSeconds * 1000 <= Date.now()) return { ok: false, error: "That access code has expired." };
      return { ok: true, tier, expSeconds, nonce: stored.nonce || compact, singleUse: Boolean(stored.singleUse), easyKey: `code:${compact}` };
    }
    if (await kvGetText(env, `codeused:${compact}`) != null) {
      return { ok: false, error: "This single-use access code has already been redeemed." };
    }
  }
  const parts = raw.split(".");
  if (parts.length !== 6 || parts[0] !== "PH1") return { ok: false, error: "That access code is not valid." };
  const [, tier, expPart, nonce, flagPart, sig] = parts;
  if (!["B", "C", "F"].includes(tier) || !/^[0-9A-Za-z]{6,24}$/.test(nonce) || !["0", "1"].includes(flagPart)) {
    return { ok: false, error: "That access code is not valid." };
  }
  const expSeconds = expPart === "0" ? 0 : parseInt(expPart, 36);
  if (!Number.isFinite(expSeconds)) return { ok: false, error: "That access code is not valid." };
  if (expSeconds && expSeconds * 1000 <= Date.now()) return { ok: false, error: "That access code has expired." };
  const data = `access.${tier}.${expPart}.${nonce}.${flagPart}`;
  const expected = (await hmacB64(tokenSecret(env), data)).slice(0, 16);
  if (!timingSafeEqual(expected, sig)) return { ok: false, error: "That access code is not valid." };
  return { ok: true, tier, expSeconds, nonce, singleUse: flagPart === "1" };
}

/* ---------- Optional KV with in-memory fallback ---------- */

async function kvGetText(env, key) {
  const store = kv(env);
  if (!store) return null;
  try { return await store.get(key); } catch (err) { console.warn("KV get failed", key, err && err.message); return null; }
}
async function kvGetJson(env, key) {
  const store = kv(env);
  if (!store) return null;
  try { return await store.get(key, "json"); } catch (err) { console.warn("KV get json failed", key, err && err.message); return null; }
}
async function kvPut(env, key, value, options) {
  const store = kv(env);
  if (!store) return false;
  try { await store.put(key, value, options); return true; } catch (err) { console.warn("KV put failed", key, err && err.message); return false; }
}
async function kvDelete(env, key) {
  const store = kv(env);
  if (!store) return false;
  try { await store.delete(key); return true; } catch (err) { console.warn("KV delete failed", key, err && err.message); return false; }
}
async function kvListKeys(env, prefix, limit = 100) {
  const store = kv(env);
  if (!store) return [];
  try {
    const out = await store.list({ prefix, limit });
    return (out && out.keys || []).map(item => item.name);
  } catch (err) { console.warn("KV list failed", prefix, err && err.message); return []; }
}

async function isBlacklisted(env, email) {
  const e = normalizeEmail(email);
  const cached = await kvGetText(env, `blacklist:${e}`);
  if (kv(env)) return cached === "1";
  if (cached != null) return cached === "1";
  return mem.blacklist.has(e);
}
async function setBlacklisted(env, email, enabled) {
  const e = normalizeEmail(email);
  if (enabled) { mem.blacklist.add(e); await kvPut(env, `blacklist:${e}`, "1"); }
  else { mem.blacklist.delete(e); await kvDelete(env, `blacklist:${e}`); }
}
async function isWhitelisted(env, email) {
  const e = normalizeEmail(email);
  const cached = await kvGetText(env, `whitelist:${e}`);
  if (kv(env)) return cached === "1";
  if (cached != null) return cached === "1";
  return mem.whitelist.has(e);
}
async function setWhitelisted(env, email, enabled) {
  const e = normalizeEmail(email);
  if (enabled) { mem.whitelist.add(e); await kvPut(env, `whitelist:${e}`, "1"); }
  else { mem.whitelist.delete(e); await kvDelete(env, `whitelist:${e}`); }
}
async function isGuestInvited(env, email) {
  const e = normalizeEmail(email);
  const cached = await kvGetText(env, `guestAccess:${e}`);
  if (kv(env)) return cached === "1";
  if (cached != null) return cached === "1";
  return mem.guests.has(e);
}
async function setGuestInvited(env, email, enabled) {
  const e = normalizeEmail(email);
  if (enabled) { mem.guests.add(e); await kvPut(env, `guestAccess:${e}`, "1"); }
  else { mem.guests.delete(e); await kvDelete(env, `guestAccess:${e}`); }
}
async function getTierOverride(env, email) {
  const e = normalizeEmail(email);
  const cached = await kvGetText(env, `tier:${e}`);
  const tier = normalizeTier(cached);
  if (kv(env)) return tier || null;
  if (tier) return tier;
  return mem.overrides.get(e) || null;
}
async function setTierOverride(env, email, tier) {
  const e = normalizeEmail(email);
  const clean = normalizeTier(tier);
  if (clean) { mem.overrides.set(e, clean); await kvPut(env, `tier:${e}`, clean); }
  else { mem.overrides.delete(e); await kvDelete(env, `tier:${e}`); }
}
async function getWhitelistMode(env) {
  const cached = await kvGetText(env, "config:whitelistMode");
  if (kv(env)) return cached === "1";
  if (cached != null) return cached === "1";
  return Boolean(mem.whitelistMode);
}
async function setWhitelistMode(env, enabled) {
  mem.whitelistMode = Boolean(enabled);
  await kvPut(env, "config:whitelistMode", enabled ? "1" : "0");
}
async function getBroadcast(env) {
  const cached = await kvGetJson(env, "broadcast:current");
  if (kv(env)) return cached && cached.message ? cached : null;
  if (cached && cached.message) return cached;
  return mem.broadcast;
}
async function setBroadcast(env, broadcast) {
  mem.broadcast = broadcast;
  if (broadcast) await kvPut(env, "broadcast:current", JSON.stringify(broadcast), { expirationTtl: Math.max(60, Math.ceil((broadcast.expiresAt - Date.now()) / 1000) + 60) });
  else await kvDelete(env, "broadcast:current");
}
function activeBroadcast(broadcast) {
  if (!broadcast || !broadcast.message) return null;
  if (broadcast.expiresAt && broadcast.expiresAt <= Date.now()) return null;
  return broadcast;
}

async function codeAlreadyUsed(env, nonce) {
  const used = await kvGetText(env, `codeused:${nonce}`);
  if (used != null) return true;
  const localExpiry = mem.usedCodes.get(nonce);
  if (localExpiry) {
    if (localExpiry > Date.now()) return true;
    mem.usedCodes.delete(nonce);
  }
  return false;
}
async function markCodeUsed(env, nonce, email, ttlSeconds) {
  const ttl = Math.max(120, Math.min(Number(ttlSeconds) || 3650 * 24 * 3600, 3650 * 24 * 3600));
  mem.usedCodes.set(nonce, Date.now() + ttl * 1000);
  await kvPut(env, `codeused:${nonce}`, normalizeEmail(email), { expirationTtl: ttl });
}

/* ---------- Daily usage counters ---------- */

function usageMemoryKey(day, email, kind) { return `${day}|${normalizeEmail(email)}|${kind}`; }
async function getUsage(env, email, kind, day = isoDay()) {
  const key = `usage:${day}:${normalizeEmail(email)}:${kind}`;
  const raw = await kvGetText(env, key);
  const parsed = raw == null ? NaN : parseInt(raw, 10);
  if (Number.isFinite(parsed)) return Math.max(0, parsed);
  return Math.max(0, mem.usage.get(usageMemoryKey(day, email, kind)) || 0);
}
async function incrementUsage(env, email, kind, by = 1) {
  const day = isoDay();
  const next = (await getUsage(env, email, kind, day)) + by;
  mem.usage.set(usageMemoryKey(day, email, kind), next);
  await kvPut(env, `usage:${day}:${normalizeEmail(email)}:${kind}`, String(next), { expirationTtl: 2 * 24 * 60 * 60 });
  return next;
}
async function usageSnapshot(env, email, tier, kind) {
  const limits = { ai: tierDefinition(tier).aiDaily, proxy: tierDefinition(tier).proxyDaily };
  const limit = limits[kind];
  const used = (tier === "admin" || tier === "B") ? await getUsage(env, email, kind) : await getUsage(env, email, kind);
  const unlimited = limit == null;
  return {
    kind, used: unlimited ? used : used,
    limit: unlimited ? null : limit,
    remaining: unlimited ? null : Math.max(0, limit - used),
    resetAt: nextUtcMidnight()
  };
}

/* ---------- Activity log + metrics ---------- */

function addActivity(type, text, email, meta = {}) {
  const entry = {
    id: randomBase62(10),
    at: Date.now(),
    type: String(type || "event").slice(0, 32),
    text: clampString(text, 260),
    email: email ? normalizeEmail(email) : null,
    ...meta
  };
  mem.activity.unshift(entry);
  if (mem.activity.length > 240) mem.activity.length = 240;
  return entry;
}

function recordMetric(path, ms, status) {
  const route = path.startsWith("/api/") ? path : "/other";
  mem.metrics.total += 1;
  if (status >= 500) mem.metrics.errors += 1;
  let item = mem.metrics.routes.get(route);
  if (!item) { item = { count: 0, errors: 0, samples: [] }; mem.metrics.routes.set(route, item); }
  item.count += 1;
  if (status >= 500) item.errors += 1;
  item.samples.push(ms);
  if (item.samples.length > 120) item.samples.shift();
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}
function metricsOverview() {
  const samples = [];
  for (const item of mem.metrics.routes.values()) samples.push(...item.samples);
  samples.sort((a, b) => a - b);
  const avg = samples.length ? Math.round(samples.reduce((sum, n) => sum + n, 0) / samples.length) : 0;
  const routes = [...mem.metrics.routes.entries()]
    .map(([route, item]) => {
      const sorted = [...item.samples].sort((a, b) => a - b);
      return {
        route, count: item.count, errors: item.errors,
        avgMs: sorted.length ? Math.round(sorted.reduce((sum, n) => sum + n, 0) / sorted.length) : 0,
        p95Ms: percentile(sorted, 95)
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  return {
    totalRequests: mem.metrics.total,
    serverErrors: mem.metrics.errors,
    uptimeSeconds: Math.floor((Date.now() - mem.metrics.startedAt) / 1000),
    avgMs: avg,
    p50Ms: percentile(samples, 50),
    p95Ms: percentile(samples, 95),
    sampleCount: samples.length,
    routes
  };
}

/* ---------- Presence + users ---------- */

function sanitizeSection(value) {
  const section = String(value || "home").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  return section || "home";
}
async function touchPresence(env, email, tier, section, state, request) {
  const e = normalizeEmail(email);
  const existing = mem.presence.get(e);
  const now = Date.now();
  const entry = {
    email: e,
    tier,
    section: section || (existing && existing.section) || "home",
    state: state === "idle" ? "idle" : "online",
    firstSeen: existing ? existing.firstSeen : now,
    lastSeen: now,
    agent: clampString(request && request.headers.get("User-Agent") || "", 160)
  };
  mem.presence.set(e, entry);
  const lastKvWrite = mem.lastKvPresenceWrite.get(e) || 0;
  if (now - lastKvWrite >= PRESENCE_KV_WRITE_INTERVAL_MS) {
    mem.lastKvPresenceWrite.set(e, now);
    await kvPut(env, `presence:${e}`, JSON.stringify(entry), { expirationTtl: PRESENCE_KV_TTL_SECONDS });
  }
  return entry;
}
function presenceStatus(entry, now = Date.now()) {
  if (!entry || !entry.lastSeen) return "offline";
  const age = now - entry.lastSeen;
  if (age > PRESENCE_IDLE_MS) return "offline";
  if (age > PRESENCE_ONLINE_MS) return "idle";
  return entry.state === "idle" ? "idle" : "online";
}
async function collectPresence(env) {
  const now = Date.now();
  const map = new Map();
  for (const entry of mem.presence.values()) map.set(entry.email, entry);
  const keys = await kvListKeys(env, "presence:", 100);
  for (const key of keys) {
    const entry = await kvGetJson(env, key);
    if (entry && entry.email && !map.has(entry.email)) map.set(entry.email, entry);
  }
  const users = [...map.values()]
    .filter(entry => now - (entry.lastSeen || 0) <= PRESENCE_IDLE_MS)
    .map(entry => ({ ...entry, status: presenceStatus(entry, now), ageMs: now - (entry.lastSeen || 0) }))
    .sort((a, b) => b.lastSeen - a.lastSeen);
  return users;
}
async function removePresence(env, email) {
  const e = normalizeEmail(email);
  mem.presence.delete(e);
  mem.lastKvPresenceWrite.delete(e);
  await kvDelete(env, `presence:${e}`);
}

/* ---------- Health snapshot (proxies + YouTube/TikTok mirrors) ---------- */

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function probeTarget(target) {
  const started = Date.now();
  try {
    const res = await fetchWithTimeout(target.url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 PortalHubHealth/1.0",
        "Accept": "text/html,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Range": "bytes=0-4096"
      }
    }, 4000);
    const latencyMs = Date.now() - started;
    const ok = res.status < 500 && res.status !== 407 && res.status !== 451;
    try { await res.body?.cancel(); } catch {}
    return { id: target.id, name: target.name, url: target.url, ok, status: res.status, latencyMs, checkedAt: Date.now() };
  } catch (err) {
    return { id: target.id, name: target.name, url: target.url, ok: false, status: 0, latencyMs: Date.now() - started, checkedAt: Date.now(), error: "timeout_or_network" };
  }
}

async function getHealthSnapshot(env) {
  const stored = await kvGetJson(env, "health:latest");
  if (stored && stored.results) return stored;
  return mem.health;
}

async function runHealthChecks(env) {
  const proxyTargets = [];
  for (const p of catalog.proxies || []) {
    if (p.healthUrl && /^https:\/\//i.test(p.healthUrl)) proxyTargets.push({ id: `proxy:${p.id}`, name: p.name, url: p.healthUrl });
  }
  const mirrorTargets = [];
  for (const m of catalog.youtube?.mirrors || []) {
    if (m.healthUrl) mirrorTargets.push({ id: `youtube:${m.id}`, name: m.name, url: m.healthUrl });
  }
  for (const m of catalog.tiktok?.mirrors || []) {
    if (m.healthUrl) mirrorTargets.push({ id: `tiktok:${m.id}`, name: m.name, url: m.healthUrl });
  }
  // Proxies and mirrors get their own slots, so many relays never push mirrors out.
  const pick = (list, max) => {
    const out = [];
    const seen = new Set();
    for (const target of list) {
      if (seen.has(target.url)) continue;
      seen.add(target.url);
      out.push(target);
      if (out.length >= max) break;
    }
    return out;
  };
  const unique = [...pick(proxyTargets, 16), ...pick(mirrorTargets, 16)];
  const results = await Promise.all(unique.map(probeTarget));
  const snapshot = { checkedAt: Date.now(), nextCheckAt: nextUtcMidnight(), results };
  mem.health = snapshot;
  await kvPut(env, "health:latest", JSON.stringify(snapshot), { expirationTtl: HEALTH_TTL_SECONDS });
  return snapshot;
}


/* ---------- Body parsing ---------- */

async function readJsonBody(request, maxBytes = MAX_JSON_BYTES) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length && length > maxBytes) {
    const err = new Error("Request body is too large.");
    err.status = 413; err.code = "BODY_TOO_LARGE";
    throw err;
  }
  const raw = await request.text();
  if (raw.length > maxBytes) {
    const err = new Error("Request body is too large.");
    err.status = 413; err.code = "BODY_TOO_LARGE";
    throw err;
  }
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      const err = new Error("Expected a JSON object.");
      err.status = 400; err.code = "INVALID_JSON";
      throw err;
    }
    return parsed;
  } catch (err) {
    if (err && err.status) throw err;
    const bad = new Error("The request body is not valid JSON.");
    bad.status = 400; bad.code = "INVALID_JSON";
    throw bad;
  }
}

/* ---------- Users, sessions, and entitlement snapshots ---------- */

async function buildUser(env, email, tier, options = {}) {
  const e = normalizeEmail(email);
  const def = tierDefinition(tier);
  const [aiUsage, proxyUsage, whitelisted, override] = await Promise.all([
    usageSnapshot(env, e, tier, "ai"),
    usageSnapshot(env, e, tier, "proxy"),
    isWhitelisted(env, e),
    options.guestMode ? Promise.resolve(null) : getTierOverride(env, e)
  ]);
  return {
    email: e,
    tier,
    tierLabel: def.label || tier,
    isAdmin: tier === "admin",
    whitelisted,
    overridden: tier !== "admin" && Boolean(override),
    limits: {
      aiDaily: def.aiDaily == null ? null : def.aiDaily,
      proxyDaily: def.proxyDaily == null ? null : def.proxyDaily,
      launchDaily: def.launchDaily == null ? null : def.launchDaily,
      devtools: Boolean(def.devtools)
    },
    usage: { ai: aiUsage, proxy: proxyUsage },
    quota: {
      aiDaily: def.aiDaily == null ? null : def.aiDaily,
      proxyDaily: def.proxyDaily == null ? null : def.proxyDaily,
      launchDaily: def.launchDaily == null ? null : def.launchDaily
    }
  };
}

function portalTimeZone(env) {
  const raw = String((env && env.PORTAL_TIMEZONE) || "").trim() || C_DAY_TIMEZONE;
  try { new Intl.DateTimeFormat("en-US", { timeZone: raw }).format(new Date()); return raw; } catch { return "UTC"; }
}

function safeTimeZone(candidate, fallback) {
  const value = String(candidate || "").trim();
  if (!value) return fallback;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date()); return value; } catch { return fallback; }
}

function endOfDayEpochSeconds(env, nowMs = Date.now(), timeZone = "") {
  const tz = safeTimeZone(timeZone, portalTimeZone(env));
  const baseMs = Math.floor(nowMs / 1000) * 1000;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date(baseMs));
    const num = (type) => Number((parts.find(p => p.type === type) || {}).value || 0);
    const year = num("year"), month = num("month"), day = num("day");
    const offsetMs = Date.UTC(year, month - 1, day, num("hour"), num("minute"), num("second")) - baseMs;
    return Math.floor((Date.UTC(year, month - 1, day + 1, 0, 0, 0) - offsetMs) / 1000);
  } catch {
    const dayMs = 24 * 60 * 60 * 1000;
    return Math.floor((Math.floor(baseMs / dayMs) + 1) * dayMs / 1000);
  }
}

function sessionExpiryForTier(env, tier, nowSec, codeExpSeconds = 0) {
  if (tier === "B" || tier === "guest") return nowSec + B_SESSION_TTL_SECONDS;
  const codeExp = Number(codeExpSeconds) > 0 ? Math.floor(Number(codeExpSeconds)) : 0;
  if (tier === "C") {
    const end = codeExp > 0 ? codeExp : endOfDayEpochSeconds(env);
    return Math.max(nowSec + 1, Math.min(end, nowSec + 24 * 60 * 60));
  }
  return nowSec + SESSION_TTL_SECONDS;
}

async function issueSession(env, email, tier, options = {}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = sessionExpiryForTier(env, tier, nowSec, options.codeExpSeconds || 0);
  const token = await signSessionToken(env, email, tier, exp, { guestMode: Boolean(options.guestMode) });
  const proxyToken = await signProxyToken(env, email, tier);
  const user = await buildUser(env, email, tier, { guestMode: Boolean(options.guestMode) });
  return { token, proxyToken, user };
}

async function requireUser(request, env, options = {}) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) {
    return { ok: false, response: errorJson("Sign in required.", 401, "AUTH_REQUIRED") };
  }
  const payload = await verifySignedToken(env, header.slice(7).trim(), "session");
  if (!payload) {
    return { ok: false, response: errorJson("Your session has expired. Please sign in again.", 401, "SESSION_EXPIRED") };
  }
  const guestMode = payload.guestMode === true;
  const email = normalizeEmail(payload.sub);
  const admin = guestMode ? false : isAdminEmail(env, email);
  if (!guestMode && !admin && await isBlacklisted(env, email)) {
    return {
      ok: false, blacklisted: true,
      response: errorJson("Your access was revoked by an admin.", 403, "BLACKLISTED", { revoked: true })
    };
  }
  const override = (admin || guestMode) ? null : await getTierOverride(env, email);
  const tier = admin ? "admin" : (guestMode ? "guest" : (override || payload.tier));
  if (!tierDefinition(tier)) {
    return { ok: false, response: errorJson("Your tier is no longer valid.", 403, "INVALID_TIER") };
  }
  if (!admin && !guestMode && tier === "guest" && !(await isGuestInvited(env, email))) {
    return { ok: false, response: errorJson("Your Guest access was removed by a Dev. Ask a Dev to add you in Guest Mode again.", 403, "GUEST_REVOKED") };
  }
  return { ok: true, email, tier, isAdmin: admin, admin, payload, guestMode };
}

async function requireAdmin(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth;
  if (!auth.isAdmin) {
    return { ok: false, response: errorJson("Admin Dev Tools are only available to owner emails.", 403, "ADMIN_ONLY") };
  }
  return auth;
}

/* ---------- Auth endpoints ---------- */

const GUEST_SESSION_LIMIT_PER_HOUR = 30;
const GUEST_SESSION_WINDOW_MS = 60 * 60 * 1000;
const guestSessionLog = globalThis.__PORTAL_HUB_GUEST_LOG || (globalThis.__PORTAL_HUB_GUEST_LOG = new Map());

function guestRequestIp(request) {
  const cf = request.headers.get("CF-Connecting-IP") || "";
  const fwd = String(request.headers.get("X-Forwarded-For") || "").split(",")[0].trim();
  return clampString(cf || fwd || "unknown", 80);
}
function guestSessionRateOk(ip) {
  const now = Date.now();
  const key = String(ip || "unknown");
  const list = (guestSessionLog.get(key) || []).filter(t => now - t < GUEST_SESSION_WINDOW_MS);
  if (list.length >= GUEST_SESSION_LIMIT_PER_HOUR) { guestSessionLog.set(key, list); return false; }
  list.push(now);
  guestSessionLog.set(key, list);
  if (guestSessionLog.size > 5000) {
    for (const [k, v] of guestSessionLog) {
      if (!v.some(t => now - t < GUEST_SESSION_WINDOW_MS)) guestSessionLog.delete(k);
      if (guestSessionLog.size <= 2500) break;
    }
  }
  return true;
}

// POST /api/auth/guest-session — no email, no code: a visitor gets a normal Guest session (same powers as B-Tier).
async function handleGuestSession(request, env) {
  if (!guestSessionRateOk(guestRequestIp(request))) {
    return errorJson("Too many guest sessions from this network in the last hour. Try again in a bit.", 429, "GUEST_FLOOD");
  }
  const email = `guest-${randomBase62(14).toLowerCase()}@guest.local`;
  const session = await issueSession(env, email, "guest", { guestMode: true });
  return json({ ok: true, ...session, guest: true });
}

async function handleLogin(request, env) {
  let body;
  try { body = await readJsonBody(request); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }
  const email = normalizeEmail(body.email);
  const code = clampString(body.code, 256).trim();
  if (!validEmail(email)) return errorJson("Enter a valid email address.", 400, "INVALID_EMAIL");

  const ownerEmail = resolveAdminEmail(env, email);
  if (ownerEmail) {
    const session = await issueSession(env, ownerEmail, "admin");
    await touchPresence(env, ownerEmail, "admin", "home", "online", request);
    addActivity("login", `Dev ${ownerEmail} signed in`, ownerEmail, { tier: "admin" });
    return json({ ok: true, ...session });
  }
  const guestInvited = await isGuestInvited(env, email);
  if (await isBlacklisted(env, email)) {
    return errorJson("This email has been blacklisted. Ask an admin to restore access.", 403, "BLACKLISTED", { revoked: true });
  }
  if (await getWhitelistMode(env) && !(await isWhitelisted(env, email)) && !guestInvited) {
    return errorJson("Whitelist-only mode is enabled. Ask the admin to whitelist this email first.", 403, "WHITELIST_ONLY");
  }

  if (!code) {
    const override = await getTierOverride(env, email);
    const tier = override || (guestInvited ? "guest" : "");
    if (!tier) {
      return errorJson("Enter a B, C, or F access code — or ask a Dev to add this email in Guest Mode so it can sign in without a code.", 401, "CODE_REQUIRED");
    }
    const session = await issueSession(env, email, tier);
    await touchPresence(env, email, tier, "home", "online", request);
    addActivity("login", override
      ? `${email} signed in as ${tierDefinition(tier).label || tier} (tier override, no code)`
      : `${email} signed in as ${tierDefinition(tier).label || tier} (Guest Mode, no code)`, email, { tier });
    return json({ ok: true, ...session });
  }

  const parsed = await verifyAccessCode(env, code);
  if (!parsed.ok) return errorJson(parsed.error, 401, "INVALID_CODE");
  if (parsed.singleUse) {
    if (await codeAlreadyUsed(env, parsed.nonce)) {
      return errorJson("This single-use access code has already been redeemed.", 401, "CODE_USED");
    }
    const remaining = parsed.expSeconds ? parsed.expSeconds - Math.floor(Date.now() / 1000) : 3650 * 24 * 3600;
    await markCodeUsed(env, parsed.nonce, email, remaining);
    if (parsed.easyKey) await kvDelete(env, parsed.easyKey);
  }

  const override = await getTierOverride(env, email);
  const tier = override || parsed.tier;
  const session = await issueSession(env, email, tier, { codeExpSeconds: parsed.expSeconds });
  await touchPresence(env, email, tier, "home", "online", request);
  addActivity("login", `${email} signed in with a ${tierDefinition(tier).label} code`, email, { tier });
  return json({ ok: true, ...session });
}

async function handleMe(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const proxyToken = await signProxyToken(env, auth.email, auth.tier);
  const user = await buildUser(env, auth.email, auth.tier, { guestMode: Boolean(auth.guestMode) });
  return json({ ok: true, proxyToken, user });
}

async function handleLogout(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (header.startsWith("Bearer ")) {
    const payload = await verifySignedToken(env, header.slice(7).trim(), "session");
    if (payload && payload.sub) {
      const email = normalizeEmail(payload.sub);
      await removePresence(env, email);
      addActivity("logout", `${email} signed out`, email, {});
    }
  }
  return json({ ok: true });
}

async function handleHeartbeat(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  let body = {};
  try { body = await readJsonBody(request, 32_000); } catch { body = {}; }
  const section = sanitizeSection(body.section);
  const state = body.state === "idle" ? "idle" : "online";
  const before = mem.presence.get(auth.email);
  const entry = await touchPresence(env, auth.email, auth.tier, section, state, request);
  if (!before || before.section !== section) {
    addActivity("section", `${auth.email} opened ${section}`, auth.email, { tier: auth.tier, section });
  }
  const broadcast = activeBroadcast(await getBroadcast(env));
  const proxyToken = await signProxyToken(env, auth.email, auth.tier);
  let incomingCall = null;
  try { incomingCall = await incomingCallFor(env, auth.email); } catch {}
  return json({
    ok: true,
    now: Date.now(),
    tier: auth.tier,
    tierLabel: tierDefinition(auth.tier).label || auth.tier,
    proxyToken,
    broadcast,
    incomingCall,
    presence: { status: presenceStatus(entry), section: entry.section }
  });
}

/* ---------- Nexus-to-Nexus calls (ring + WebRTC signaling through the Worker) ---------- */

const CALL_TTL_MS = 5 * 60 * 1000;
const CALL_RING_MS = 55 * 1000;

function callPublic(record) {
  if (!record) return null;
  return {
    id: record.id, from: record.from, fromTier: record.fromTier, to: record.to,
    state: record.state, offer: record.offer || "", answer: record.answer || "",
    createdAt: record.createdAt, updatedAt: record.updatedAt
  };
}
function callExpired(record) {
  if (!record) return true;
  const age = Date.now() - Number(record.createdAt || 0);
  if (age > CALL_TTL_MS) return true;
  if (record.state === "ringing" && age > CALL_RING_MS) return true;
  return false;
}
async function getCallRecord(env, id) {
  const key = clampString(String(id || ""), 80).trim();
  if (!key) return null;
  let record = mem.calls.get(key) || null;
  if (!record) {
    const cached = await kvGetJson(env, `call:${key}`);
    if (cached && typeof cached === "object" && cached.id) { record = cached; mem.calls.set(key, record); }
  }
  if (!record) return null;
  if (callExpired(record) && record.state !== "missed" && record.state !== "ended" && record.state !== "declined") {
    record = { ...record, state: "missed" };
    await saveCallRecord(env, record);
  }
  return record;
}
async function saveCallRecord(env, record) {
  record.updatedAt = Date.now();
  mem.calls.set(record.id, record);
  await kvPut(env, `call:${record.id}`, JSON.stringify(record), { expirationTtl: 600 });
  if (record.state === "ringing") {
    await kvPut(env, `call:in:${record.to}`, record.id, { expirationTtl: 300 });
  } else {
    try {
      const current = await kvGetText(env, `call:in:${record.to}`);
      if (current === record.id) await kvDelete(env, `call:in:${record.to}`);
    } catch {}
  }
}
async function incomingCallFor(env, email) {
  try {
    const id = await kvGetText(env, `call:in:${email}`);
    if (!id) return null;
    const record = await getCallRecord(env, id);
    if (!record || record.state !== "ringing" || record.to !== email) {
      if (record && record.to === email) await saveCallRecord(env, record);
      else await kvDelete(env, `call:in:${email}`);
      return null;
    }
    return callPublic(record);
  } catch { return null; }
}
async function handleCall(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJsonBody(request, 128_000); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }
  const action = String(body.action || "").trim();
  const email = auth.email;
  const id = clampString(String(body.id || ""), 80).trim();

  if (action === "start") {
    const to = normalizeEmail(body.to);
    if (!validEmail(to)) return errorJson("Enter a valid email address to call.", 400, "INVALID_EMAIL");
    if (to === email) return errorJson("You cannot call yourself.", 400, "CALL_SELF");
    if (await isBlacklisted(env, to)) return errorJson("That email has been blacklisted.", 403, "CALL_BLOCKED");
    const offer = typeof body.sdp === "string" ? clampString(body.sdp, 60000) : "";
    if (!offer) return errorJson("The call could not start.", 400, "CALL_NO_OFFER");
    const callId = randomId("call_");
    const record = {
      id: callId, from: email, fromTier: auth.tier, to,
      state: "ringing", offer, answer: "", createdAt: Date.now(), updatedAt: Date.now()
    };
    mem.calls.set(callId, record);
    await saveCallRecord(env, record);
    addActivity("call", `${email} is calling ${to}`, email, { to });
    return json({ ok: true, call: callPublic(record) });
  }
  if (action === "status") {
    if (!id) return errorJson("Missing call id.", 400, "CALL_NO_ID");
    const record = await getCallRecord(env, id);
    if (!record || (record.from !== email && record.to !== email)) return errorJson("That call has ended.", 404, "CALL_NOT_FOUND");
    return json({ ok: true, call: callPublic(record) });
  }
  if (action === "incoming") {
    const call = await incomingCallFor(env, email);
    return json({ ok: true, call });
  }
  if (action === "answer") {
    if (!id) return errorJson("Missing call id.", 400, "CALL_NO_ID");
    const record = await getCallRecord(env, id);
    if (!record || record.to !== email) return errorJson("That call has ended.", 404, "CALL_NOT_FOUND");
    if (record.state !== "ringing") return json({ ok: true, call: callPublic(record) });
    if (body.accept === false) {
      const next = { ...record, state: "declined" };
      await saveCallRecord(env, next);
      addActivity("call", `${email} declined a call from ${record.from}`, email, { from: record.from });
      return json({ ok: true, call: callPublic(next) });
    }
    const answer = typeof body.sdp === "string" ? clampString(body.sdp, 60000) : "";
    if (!answer) return errorJson("The call could not be answered.", 400, "CALL_NO_ANSWER");
    const next = { ...record, state: "accepted", answer };
    await saveCallRecord(env, next);
    addActivity("call", `${email} answered a call from ${record.from}`, email, { from: record.from });
    return json({ ok: true, call: callPublic(next) });
  }
  if (action === "end") {
    if (!id) return errorJson("Missing call id.", 400, "CALL_NO_ID");
    const record = await getCallRecord(env, id);
    if (!record || (record.from !== email && record.to !== email)) return json({ ok: true, call: null });
    const next = { ...record, state: record.state === "ringing" ? "missed" : "ended" };
    await saveCallRecord(env, next);
    return json({ ok: true, call: callPublic(next) });
  }
  return errorJson("Unknown call action.", 400, "CALL_BAD_ACTION");
}

/* ---------- Admin Dev Tools endpoints ---------- */

async function collectAdminLists(env) {
  const [blacklistKeys, whitelistKeys, guestKeys, overrideKeys] = await Promise.all([
    kvListKeys(env, "blacklist:", 200),
    kvListKeys(env, "whitelist:", 200),
    kvListKeys(env, "guestAccess:", 200),
    kvListKeys(env, "tier:", 200)
  ]);
  const useKv = Boolean(kv(env));
  const blacklist = new Set(useKv ? blacklistKeys.map(k => k.slice("blacklist:".length)) : mem.blacklist);
  const whitelist = new Set(useKv ? whitelistKeys.map(k => k.slice("whitelist:".length)) : mem.whitelist);
  const guests = new Set(useKv ? guestKeys.map(k => k.slice("guestAccess:".length)) : mem.guests);
  const overrides = new Map(useKv ? [] : mem.overrides);
  for (const key of overrideKeys) {
    const email = key.slice("tier:".length);
    const tier = normalizeTier(await kvGetText(env, key));
    if (tier) overrides.set(email, tier);
  }
  for (const e of [...blacklist, ...whitelist, ...guests, ...overrides.keys()]) {
    // Keep an eye on case: all stored keys are lower-case, but normalize defensively.
    const normalized = normalizeEmail(e);
    if (normalized !== e) {
      if (blacklist.delete(e)) blacklist.add(normalized);
      if (whitelist.delete(e)) whitelist.add(normalized);
      if (guests.delete(e)) guests.add(normalized);
      if (overrides.has(e)) { const t = overrides.get(e); overrides.delete(e); overrides.set(normalized, t); }
    }
  }
  return { blacklist, whitelist, guests, overrides };
}

async function handleAdminOverview(request, env) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  const [presence, lists, broadcast, health, whitelistMode] = await Promise.all([
    collectPresence(env),
    collectAdminLists(env),
    getBroadcast(env),
    getHealthSnapshot(env),
    getWhitelistMode(env)
  ]);
  const now = Date.now();
  const ownerEmails = [...adminEmailSet(env)];
  const known = new Map();
  for (const entry of presence) {
    const admin = isAdminEmail(env, entry.email);
    const override = admin ? null : (lists.overrides.get(entry.email) || null);
    known.set(entry.email, {
      email: entry.email,
      tier: admin ? "admin" : (override || entry.tier),
      tierLabel: admin ? "Admin" : tierDefinition(override || entry.tier).label || (override || entry.tier),
      status: entry.status,
      section: entry.section || "—",
      lastSeen: entry.lastSeen || 0,
      firstSeen: entry.firstSeen || 0,
      ageMs: entry.ageMs || 0,
      blacklisted: lists.blacklist.has(entry.email),
      whitelisted: lists.whitelist.has(entry.email),
      guest: lists.guests.has(entry.email),
      override,
      isAdmin: admin,
      online: entry.status === "online",
      idle: entry.status === "idle"
    });
  }
  const addKnown = (email, fallbackTier = "—") => {
    const e = normalizeEmail(email);
    if (!e || known.has(e)) return;
    const admin = isAdminEmail(env, e);
    const override = admin ? null : (lists.overrides.get(e) || null);
    known.set(e, {
      email: e,
      tier: admin ? "admin" : (override || fallbackTier),
      tierLabel: admin ? "Admin" : (override ? (tierDefinition(override).label || override) : fallbackTier),
      status: "offline",
      section: "—",
      lastSeen: 0,
      firstSeen: 0,
      ageMs: null,
      blacklisted: lists.blacklist.has(e),
      whitelisted: lists.whitelist.has(e),
      guest: lists.guests.has(e),
      override,
      isAdmin: admin,
      online: false,
      idle: false
    });
  };
  lists.blacklist.forEach(e => addKnown(e));
  lists.whitelist.forEach(e => addKnown(e));
  lists.guests.forEach(e => addKnown(e));
  lists.overrides.forEach((_, e) => addKnown(e, lists.overrides.get(e)));
  ownerEmails.forEach(e => addKnown(e, "admin"));
  const order = { online: 0, idle: 1, offline: 2 };
  const users = [...known.values()].sort((a, b) => {
    const diff = (order[a.status] ?? 3) - (order[b.status] ?? 3);
    if (diff) return diff;
    if ((b.lastSeen || 0) !== (a.lastSeen || 0)) return (b.lastSeen || 0) - (a.lastSeen || 0);
    return a.email.localeCompare(b.email);
  });
  return json({
    ok: true,
    now,
    users,
    ownerEmails,
    lists: {
      blacklist: [...lists.blacklist].sort(),
      whitelist: [...lists.whitelist].sort(),
      guests: [...lists.guests].sort(),
      overrides: [...lists.overrides.entries()].map(([email, tier]) => ({ email, tier })).sort((a, b) => a.email.localeCompare(b.email))
    },
    whitelistMode,
    broadcast: activeBroadcast(broadcast),
    activity: mem.activity.slice(0, 80),
    health,
    metrics: metricsOverview(),
    worker: {
      version: VERSION,
      kv: Boolean(kv(env)),
      aiBinding: Boolean(env && env.AI && typeof env.AI.run === "function"),
      setupMode: isSetupMode(env),
      colo: request.cf && request.cf.colo || null,
      startedAt: mem.metrics.startedAt
    },
    tiers: catalog.tiers
  });
}

async function handleAdminAction(request, env, ctx) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJsonBody(request); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }
  const action = clampString(body.action, 40).trim().toLowerCase();
  const email = normalizeEmail(body.email);
  const now = Date.now();

  if (["blacklist", "unblacklist", "whitelist", "unwhitelist", "add-guest", "remove-guest", "set-tier", "clear-tier"].includes(action)) {
    if (!validEmail(email)) return errorJson("Enter a valid email address for this action.", 400, "INVALID_EMAIL");
    if (action === "blacklist") {
      await setBlacklisted(env, email, true);
      await setWhitelisted(env, email, false);
      await removePresence(env, email);
      addActivity("admin", `${auth.email} blacklisted ${email}`, email, { action });
      return json({ ok: true, action, email });
    }
    if (action === "unblacklist") {
      await setBlacklisted(env, email, false);
      addActivity("admin", `${auth.email} removed ${email} from the blacklist`, email, { action });
      return json({ ok: true, action, email });
    }
    if (action === "add-guest") {
      await setGuestInvited(env, email, true);
      await setBlacklisted(env, email, false);
      addActivity("admin", `${auth.email} added ${email} in Guest Mode (no-code sign-in)`, email, { action });
      return json({ ok: true, action, email });
    }
    if (action === "remove-guest") {
      await setGuestInvited(env, email, false);
      await removePresence(env, email);
      addActivity("admin", `${auth.email} removed ${email}'s Guest Mode access`, email, { action });
      return json({ ok: true, action, email });
    }
    if (action === "whitelist") {
      await setWhitelisted(env, email, true);
      await setBlacklisted(env, email, false);
      addActivity("admin", `${auth.email} whitelisted ${email}`, email, { action });
      return json({ ok: true, action, email });
    }
    if (action === "unwhitelist") {
      await setWhitelisted(env, email, false);
      addActivity("admin", `${auth.email} removed ${email} from the whitelist`, email, { action });
      return json({ ok: true, action, email });
    }
    if (action === "set-tier") {
      const tier = normalizeTier(body.tier);
      if (!tier) return errorJson("Choose B, C, or F for the tier override.", 400, "INVALID_TIER");
      await setTierOverride(env, email, tier);
      addActivity("admin", `${auth.email} set ${email} to ${tierDefinition(tier).label} override`, email, { action, tier });
      return json({ ok: true, action, email, tier });
    }
    if (action === "clear-tier") {
      await setTierOverride(env, email, null);
      addActivity("admin", `${auth.email} cleared the tier override for ${email}`, email, { action });
      return json({ ok: true, action, email });
    }
  }

  if (action === "broadcast") {
    const message = clampString(body.message, 380).replace(/\s+/g, " ").trim();
    if (message.length < 2) return errorJson("Write a broadcast message first.", 400, "EMPTY_BROADCAST");
    const tone = ["info", "warning", "success"].includes(body.tone) ? body.tone : "info";
    const hours = Math.min(168, Math.max(0.25, Number(body.expiresInHours) || 24));
    const broadcast = {
      id: randomBase62(12),
      message: clampString(message, 380),
      tone,
      createdAt: now,
      expiresAt: now + Math.round(hours * 3600 * 1000),
      createdBy: auth.email
    };
    await setBroadcast(env, broadcast);
    addActivity("broadcast", `${auth.email} sent a global broadcast`, auth.email, { action });
    return json({ ok: true, broadcast });
  }
  if (action === "clear-broadcast") {
    await setBroadcast(env, null);
    addActivity("broadcast", `${auth.email} cleared the global broadcast`, auth.email, { action });
    return json({ ok: true });
  }
  if (action === "whitelist-mode") {
    const enabled = Boolean(body.enabled);
    await setWhitelistMode(env, enabled);
    addActivity("admin", `${auth.email} turned whitelist-only mode ${enabled ? "on" : "off"}`, auth.email, { action });
    return json({ ok: true, whitelistMode: enabled });
  }
  return errorJson("Unknown admin action.", 400, "UNKNOWN_ACTION");
}

async function handleAdminCodes(request, env) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJsonBody(request); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }
  const tier = normalizeTier(body.tier);
  if (!tier || tier === "admin") return errorJson("Choose B-Tier, C-Tier, or F-Tier for generated codes.", 400, "INVALID_TIER");
  const hoursRaw = Number(body.expiresInHours);
  const hours = Number.isFinite(hoursRaw) && hoursRaw > 0 ? Math.min(8760, hoursRaw) : 0;
  const singleUse = Boolean(body.singleUse);
  const count = Math.max(1, Math.min(10, Math.floor(Number(body.count) || 1)));
  const nowSec = Math.floor(Date.now() / 1000);
  const requestedTimeZone = clampString(body.timeZone || "", 80).trim();
  let expSeconds = 0;
  if (tier === "B") expSeconds = 0;
  else if (tier === "C") expSeconds = endOfDayEpochSeconds(env, Date.now(), requestedTimeZone);
  else expSeconds = hours > 0 ? nowSec + Math.round(hours * 3600) : 0;
  const codes = [];
  if (kv(env)) {
    for (let i = 0; i < count; i++) {
      const code = newEasyCode();
      const compact = normalizeEasyCode(code);
      const entry = { tier, expSeconds: expSeconds || 0, singleUse, nonce: compact, createdAt: Date.now() };
      await kvPut(env, `code:${compact}`, JSON.stringify(entry), easyCodeExpiry(expSeconds) || undefined);
      codes.push({
        code, tier,
        tierLabel: tierDefinition(tier).label || tier,
        expiresAt: expSeconds ? expSeconds * 1000 : null,
        singleUse
      });
    }
  } else for (let i = 0; i < count; i++) {
    const nonce = randomBase62(8);
    const code = await signAccessCode(env, tier, expSeconds, nonce, singleUse);
    codes.push({
      code, tier,
      tierLabel: tierDefinition(tier).label || tier,
      expiresAt: expSeconds ? expSeconds * 1000 : null,
      singleUse
    });
  }
  addActivity("codes", `${auth.email} generated ${codes.length} ${tierDefinition(tier).label} code${codes.length === 1 ? "" : "s"}`, auth.email, { tier });
  return json({ ok: true, codes, createdAt: Date.now(), kvStoredSingleUse: Boolean(kv(env)) });
}

/* ---------- Music: free full songs (Audius + Internet Archive, no keys) ---------- */

function musicTrackFromAudius(t) {
  if (!t || !t.id) return null;
  const artwork = t.artwork && typeof t.artwork === "object" ? (t.artwork["480x480"] || t.artwork["150x150"] || t.artwork["1000x1000"] || "") : "";
  const permalink = String(t.permalink || "");
  return {
    source: "audius",
    id: String(t.id),
    title: clampString(t.title || "Untitled", 220),
    artist: clampString(t.user?.name || t.user?.handle || "", 140),
    album: clampString(t.genre || "", 100),
    duration: Math.max(0, Math.round(Number(t.duration) || 0)),
    artwork: /^https:\/\//i.test(artwork) ? artwork : "",
    year: String(t.release_date || "").slice(0, 4),
    license: String(t.license || ""),
    pageUrl: permalink ? `https://audius.co${permalink.startsWith("/") ? "" : "/"}${permalink}` : "",
    direct: `https://api.audius.co/v1/tracks/${encodeURIComponent(t.id)}/stream?app_name=Nexus`
  };
}
function parseArchiveDuration(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return 0;
  if (s.includes(":")) {
    const parts = s.split(":").map(Number);
    if (parts.some(n => !Number.isFinite(n))) return 0;
    return Math.max(0, Math.round(parts.reduce((sum, n) => sum * 60 + n, 0)));
  }
  const n = Number(s);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}
function archiveArtist(meta) {
  const c = meta && meta.creator;
  if (Array.isArray(c)) return clampString(c.filter(Boolean).join(", "), 140);
  return clampString(c || "", 140);
}
function archiveTrackFromFile(item, file) {
  const identifier = String(item && item.identifier || "");
  const name = String(file && file.name || "");
  if (!identifier || !name) return null;
  const fallbackTitle = name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_]+/g, " ").trim();
  return {
    source: "archive",
    id: `${identifier}/${name}`,
    title: clampString(file.title || fallbackTitle || "Untitled", 220),
    artist: archiveArtist(item.metadata),
    album: clampString(item.metadata?.title || identifier, 140),
    duration: parseArchiveDuration(file.length),
    artwork: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
    year: clampString(String(item.metadata?.year || item.metadata?.date || "").slice(0, 4), 8),
    license: clampString(String(item.metadata?.licenseurl || ""), 400),
    pageUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
    direct: `https://archive.org/download/${encodeURIComponent(identifier)}/${name.split("/").map(encodeURIComponent).join("/")}`
  };
}
function publicMusicTrack(track) {
  return {
    source: track.source, id: track.id, title: track.title, artist: track.artist,
    album: track.album, duration: track.duration, artwork: track.artwork,
    year: track.year || "", pageUrl: track.pageUrl || "", direct: track.direct || ""
  };
}
function privateMusicDetails(track) {
  return { track: publicMusicTrack(track), license: track.license || "", year: track.year || "" };
}
async function searchAudiusTracks(query, limit = 8) {
  try {
    const res = await fetchWithTimeout(`https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=Nexus&limit=${limit}`, {
      headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
    }, 9000);
    if (!res.ok) return [];
    const data = await res.json();
    return ((data && data.data) || []).map(musicTrackFromAudius).filter(Boolean);
  } catch { return []; }
}
async function searchArchiveTracks(query, limit = 6) {
  try {
    const safeQuery = String(query || "").replace(/["\\]/g, " ").trim();
    if (!safeQuery) return [];
    const q = `collection:netlabels AND mediatype:audio AND (${safeQuery})`;
    const res = await fetchWithTimeout(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&fl%5B%5D=year&fl%5B%5D=licenseurl&rows=${Math.max(1, limit)}&page=1&output=json&sort%5B%5D=downloads+desc`, {
      headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
    }, 9000);
    if (!res.ok) return [];
    const data = await res.json();
    const docs = ((data && data.response && data.response.docs) || []).slice(0, 4);
    const items = await Promise.all(docs.map(async doc => {
      if (!doc || !doc.identifier) return null;
      try {
        const mres = await fetchWithTimeout(`https://archive.org/metadata/${encodeURIComponent(doc.identifier)}`, {
          headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
        }, 8000);
        if (!mres.ok) return null;
        const m = await mres.json();
        return {
          identifier: doc.identifier,
          metadata: {
            ...(m.metadata || {}),
            ...(doc.title ? { title: doc.title } : {}),
            ...(doc.creator ? { creator: doc.creator } : {}),
            ...(doc.year ? { year: doc.year } : {}),
            ...(doc.licenseurl ? { licenseurl: doc.licenseurl } : {})
          },
          files: m.files || []
        };
      } catch { return null; }
    }));
    const out = [];
    for (const item of items) {
      if (!item) continue;
      const files = (item.files || []).filter(f => f && /\.mp3$/i.test(f.name || "")).slice(0, 2);
      for (const f of files) {
        const track = archiveTrackFromFile(item, f);
        if (track) out.push(track);
        if (out.length >= limit) break;
      }
      if (out.length >= limit) break;
    }
    return out;
  } catch { return []; }
}
async function handleMusicSearch(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const query = clampString(url.searchParams.get("q") || "", 120).trim();
  if (!query) return errorJson("Type a song, artist, or album to search for.", 400, "QUERY_REQUIRED");
  const [audius, archive] = await Promise.all([searchAudiusTracks(query, 8), searchArchiveTracks(query, 6)]);
  const results = [...audius, ...archive].slice(0, 14);
  return json({ ok: true, query, results: results.map(publicMusicTrack), counts: { audius: audius.length, archive: archive.length } });
}
async function handleMusicTracks(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const rawId = clampString(url.searchParams.get("id") || "", 400).trim();
  if (!rawId) return errorJson("Choose a song first.", 400, "ID_REQUIRED");
  const splitAt = rawId.indexOf(":");
  const source = splitAt > 0 ? rawId.slice(0, splitAt) : "";
  const id = splitAt > 0 ? rawId.slice(splitAt + 1) : rawId;
  if (source === "audius" && /^[A-Za-z0-9]{4,40}$/.test(id)) {
    let track = null;
    try {
      const res = await fetchWithTimeout(`https://api.audius.co/v1/tracks/${encodeURIComponent(id)}?app_name=Nexus`, {
        headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
      }, 9000);
      if (res.ok) { const data = await res.json(); track = musicTrackFromAudius(data && data.data); }
    } catch {}
    if (!track) return errorJson("That Audius song could not be loaded.", 404, "TRACK_NOT_FOUND");
    let similar = [];
    try {
      const rel = await fetchWithTimeout(`https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/related?app_name=Nexus&limit=6`, {
        headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
      }, 8000);
      if (rel.ok) { const data = await rel.json(); similar = ((data && data.data) || []).map(musicTrackFromAudius).filter(Boolean).slice(0, 6); }
    } catch {}
    return json({ ok: true, ...privateMusicDetails(track), lyrics: "", similar: similar.map(publicMusicTrack) });
  }
  if (source === "archive") {
    const slash = id.indexOf("/");
    const identifier = slash > 0 ? id.slice(0, slash) : id;
    const fileName = slash > 0 ? id.slice(slash + 1) : "";
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(identifier)) return errorJson("That Archive song could not be loaded.", 400, "BAD_ID");
    try {
      const res = await fetchWithTimeout(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
        headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
      }, 9000);
      if (!res.ok) return errorJson("That Archive song could not be loaded.", 404, "TRACK_NOT_FOUND");
      const data = await res.json();
      const item = { identifier, metadata: data.metadata || {}, files: data.files || [] };
      const file = (item.files || []).find(f => f && f.name === fileName) || (item.files || []).find(f => f && /\.mp3$/i.test(f.name || ""));
      const track = archiveTrackFromFile(item, file);
      if (!track) return errorJson("That Archive song has no MP3 file.", 404, "TRACK_NOT_FOUND");
      return json({ ok: true, ...privateMusicDetails(track), lyrics: "", similar: [] });
    } catch { return errorJson("That Archive song could not be loaded.", 502, "TRACK_ERROR"); }
  }
  return errorJson("Unknown song source.", 400, "BAD_SOURCE");
}
async function handleMusicStream(request, env, url) {
  const pt = url.searchParams.get("pt") || "";
  const proxyAuth = await verifySignedToken(env, pt, "proxy");
  if (!proxyAuth) return errorJson("Proxy session expired. Reload Nexus and try again.", 401, "PROXY_TOKEN");
  const src = url.searchParams.get("src") === "archive" ? "archive" : "audius";
  let target = "";
  let defaultType = "audio/mpeg";
  if (src === "audius") {
    const id = clampString(url.searchParams.get("id") || "", 40).trim();
    if (!/^[A-Za-z0-9]{4,40}$/.test(id)) return errorJson("Bad track id.", 400, "BAD_TRACK");
    target = `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=Nexus`;
  } else {
    const item = clampString(url.searchParams.get("item") || "", 120).trim();
    const file = clampString(url.searchParams.get("file") || "", 300).trim();
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(item) || !file || /^https?:/i.test(file) || file.includes("..")) return errorJson("Bad archive track.", 400, "BAD_TRACK");
    target = `https://archive.org/download/${encodeURIComponent(item)}/${file.split("/").map(encodeURIComponent).join("/")}`;
    if (/\.mp4$/i.test(file)) defaultType = "video/mp4";
  }
  const headers = new Headers({
    "User-Agent": DESKTOP_UA, "Accept": "audio/*,video/*,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9", "Referer": target
  });
  const range = request.headers.get("Range");
  if (range) headers.set("Range", range);
  let upstream;
  try {
    upstream = await fetchWithTimeout(target, { method: request.method === "HEAD" ? "HEAD" : "GET", headers, redirect: "follow" }, 25000);
  } catch {
    return textResponse("The music source did not respond. Try again in a moment.", 502, "text/plain; charset=utf-8");
  }
  if (!upstream.ok && upstream.status !== 206) {
    return textResponse("The music source could not play that song.", upstream.status === 404 ? 404 : 502, "text/plain; charset=utf-8");
  }
  const out = new Headers();
  out.set("Content-Type", upstream.headers.get("content-type") || defaultType);
  const length = upstream.headers.get("content-length");
  if (length) out.set("Content-Length", length);
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) out.set("Content-Range", contentRange);
  out.set("Accept-Ranges", "bytes");
  out.set("Cache-Control", "no-store");
  out.set("Access-Control-Allow-Origin", "*");
  out.set("X-Content-Type-Options", "nosniff");
  return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status === 206 ? 206 : 200, headers: out });
}

async function handleAdminGuestMode(request, env, ctx) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJsonBody(request); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }
  const email = normalizeEmail(body.email);
  if (!validEmail(email)) return errorJson("Enter a valid email address to preview in Guest Mode.", 400, "INVALID_EMAIL");
  if (!isAdminEmail(env, email)) {
    await setGuestInvited(env, email, true);
    if (await isBlacklisted(env, email)) await setBlacklisted(env, email, false);
  }
  const session = await issueSession(env, email, "guest", { guestMode: true });
  await touchPresence(env, email, "guest", "home", "online", request);
  addActivity("login", `${auth.email} opened Guest Mode as ${email} — email now gets no-code Guest sign-in`, email, { tier: "guest", preview: true });
  return json({ ok: true, ...session });
}

async function handleGuestCheck(request, env) {
  let body;
  try { body = await readJsonBody(request); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }
  const email = normalizeEmail(body.email);
  if (!validEmail(email)) return json({ ok: true, validEmail: false, dev: false, guest: false, override: null, blocked: "" });
  const dev = isAdminEmail(env, email);
  const [guestInvited, override, blacklisted, whitelisted, whitelistMode] = await Promise.all([
    isGuestInvited(env, email),
    getTierOverride(env, email),
    isBlacklisted(env, email),
    isWhitelisted(env, email),
    getWhitelistMode(env)
  ]);
  let blocked = "";
  if (!dev) {
    if (blacklisted) blocked = "blacklisted";
    else if (whitelistMode && !whitelisted && !guestInvited) blocked = "whitelist";
  }
  return json({
    ok: true, validEmail: true, dev,
    guest: !dev && guestInvited,
    override: dev ? null : (override || null),
    blocked
  });
}

async function handleAdminRefresh(request, env, ctx) {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  const health = await runHealthChecks(env);
  try {
    if (ctx && ctx.waitUntil && typeof caches !== "undefined" && caches.default) {
      ctx.waitUntil(caches.default.delete(new Request(new URL("/api/daily-feed", request.url).toString(), { method: "GET" })));
    }
  } catch {}
  addActivity("refresh", `${auth.email} forced a daily refresh`, auth.email, { action: "refresh" });
  return json({ ok: true, health, metrics: metricsOverview(), refreshedAt: Date.now() });
}

async function handleHealthcheck(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";
  let snapshot = await getHealthSnapshot(env);
  const maxAge = force && auth.isAdmin ? 0 : 12 * 60 * 60 * 1000;
  if (!snapshot || !snapshot.checkedAt || (Date.now() - snapshot.checkedAt > maxAge)) {
    snapshot = await runHealthChecks(env);
  }
  return json({ ok: true, health: snapshot });
}


/* ---------- YouTube search with automatic instance fallback ---------- */

const DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1";

function parseDurationText(value) {
  const text = String(value || "").trim();
  if (!text) return 0;
  if (/^\d+$/.test(text)) return Number(text);
  const parts = text.split(":").map(n => parseInt(n, 10));
  if (parts.some(n => !Number.isFinite(n))) return 0;
  return parts.reduce((total, n) => total * 60 + n, 0);
}
function youtubeIdFromUrl(value) {
  try {
    const url = new URL(value, "https://www.youtube.com");
    if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || null;
    if (url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/embed/") || url.pathname.startsWith("/live/")) {
      return url.pathname.split("/").filter(Boolean)[1] || null;
    }
    return url.searchParams.get("v");
  } catch {}
  const match = String(value || "").match(/[?&]v=([A-Za-z0-9_-]{11})|(?:youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
  return match ? (match[1] || match[2]) : null;
}
function ytThumb(id) { return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`; }

function extractJsonObjectAfter(text, marker) {
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) return null;
  const start = text.indexOf("{", markerIndex + marker.length);
  if (start < 0) return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function collectYouTubeRenderers(root, maxItems = 20) {
  const out = [];
  const seen = new Set();
  const stack = [root];
  let steps = 0;
  while (stack.length && out.length < maxItems && steps < 8000) {
    steps++;
    const node = stack.pop();
    if (!node || typeof node !== "object") continue;
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) stack.push(node[i]);
      continue;
    }
    const renderer = node.videoRenderer;
    if (renderer && renderer.videoId && !seen.has(renderer.videoId)) {
      const id = String(renderer.videoId);
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
        seen.add(id);
        const title = renderer.title?.runs?.map(r => r.text || "").join("") || renderer.title?.simpleText || "Untitled video";
        const author = renderer.ownerText?.runs?.map(r => r.text || "").join("") ||
          renderer.longBylineText?.runs?.map(r => r.text || "").join("") ||
          renderer.shortBylineText?.runs?.map(r => r.text || "").join("") || "";
        out.push({
          id,
          title: clampString(title, 180),
          author: clampString(author, 90),
          duration: parseDurationText(renderer.lengthText?.simpleText || ""),
          thumbnail: ytThumb(id),
          url: `https://www.youtube.com/watch?v=${id}`
        });
      }
    }
    const values = Object.values(node);
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i] && typeof values[i] === "object") stack.push(values[i]);
    }
  }
  return out;
}

async function searchYouTubeDirect(query) {
  const endpoint = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=US&persist_hl=1&persist_gl=1`;
  const res = await fetchWithTimeout(endpoint, {
    headers: {
      "User-Agent": DESKTOP_UA,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Cookie": "CONSENT=YES+cb.20210328-17-p0.en+FX+123"
    },
    redirect: "follow"
  }, 5000);
  if (!res.ok) throw new Error(`YouTube returned ${res.status}`);
  const html = await res.text();
  const raw = extractJsonObjectAfter(html, "ytInitialData");
  if (!raw) throw new Error("YouTube search data was not found");
  const data = safeJsonParse(raw, null);
  const items = collectYouTubeRenderers(data, 18);
  if (!items.length) throw new Error("YouTube returned no videos");
  return { items, source: "YouTube" };
}

async function searchPiped(base, query) {
  const endpoint = `${String(base).replace(/\/$/, "")}/search?q=${encodeURIComponent(query)}&filter=videos`;
  const res = await fetchWithTimeout(endpoint, {
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, 5000);
  if (!res.ok) throw new Error(`Piped returned ${res.status}`);
  const data = await res.json();
  if (!data || !Array.isArray(data.items)) throw new Error("Piped returned no list");
  const seen = new Set();
  const items = [];
  for (const item of data.items) {
    if (item.type && item.type !== "stream") continue;
    const id = youtubeIdFromUrl(item.url || "") || youtubeIdFromUrl(item.uploaderUrl || "");
    if (!id || seen.has(id) || !/^[A-Za-z0-9_-]{11}$/.test(id)) continue;
    seen.add(id);
    items.push({
      id,
      title: clampString(item.title || "Untitled video", 180),
      author: clampString(item.uploaderName || "", 90),
      duration: Number(item.duration || 0) || 0,
      thumbnail: ytThumb(id),
      url: `https://www.youtube.com/watch?v=${id}`
    });
    if (items.length >= 18) break;
  }
  if (!items.length) throw new Error("Piped returned no videos");
  return { items, source: `Piped · ${new URL(base).hostname}` };
}

async function searchInvidious(base, query) {
  const endpoint = `${String(base).replace(/\/$/, "")}/api/v1/search?q=${encodeURIComponent(query)}&type=video`;
  const res = await fetchWithTimeout(endpoint, {
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, 5000);
  if (!res.ok) throw new Error(`Invidious returned ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Invidious returned no list");
  const seen = new Set();
  const items = [];
  for (const item of data) {
    const id = item.videoId && /^[A-Za-z0-9_-]{11}$/.test(item.videoId) ? item.videoId : null;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    items.push({
      id,
      title: clampString(item.title || "Untitled video", 180),
      author: clampString(item.author || "", 90),
      duration: Number(item.lengthSeconds || 0) || 0,
      thumbnail: ytThumb(id),
      url: `https://www.youtube.com/watch?v=${id}`
    });
    if (items.length >= 18) break;
  }
  if (!items.length) throw new Error("Invidious returned no videos");
  return { items, source: `Invidious · ${new URL(base).hostname}` };
}

async function handleYouTubeSearch(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const query = clampString(url.searchParams.get("q") || "", 120).trim();
  if (!query) return errorJson("Enter a search term or paste a YouTube link.", 400, "QUERY_REQUIRED");
  const direct = youtubeIdFromUrl(query);
  if (direct) {
    return json({
      ok: true, query, source: "Direct link",
      items: [{ id: direct, title: "Pasted YouTube video", author: "", duration: 0, thumbnail: ytThumb(direct), url: `https://www.youtube.com/watch?v=${direct}` }]
    });
  }

  const apis = catalog.youtube?.searchApis || {};
  const invidious = (apis.invidious || []).filter(Boolean).slice(0, 2);
  const piped = (apis.piped || []).filter(Boolean).slice(0, 2);
  const tasks = [searchYouTubeDirect(query)];
  for (const base of piped) tasks.push(searchPiped(base, query));
  for (const base of invidious) tasks.push(searchInvidious(base, query));

  try {
    const result = await Promise.any(tasks);
    return json({ ok: true, query, ...result });
  } catch {
    return errorJson("YouTube search sources did not respond. Try again, or add a working Piped/Invidious API in catalog.json.", 502, "SEARCH_UNAVAILABLE");
  }
}

/* ---------- TikTok resolver (direct id + public resolver APIs + mirror playback) ---------- */

const TIKTOK_RESOLVE_CACHE_MS = 2 * 60 * 1000;
const TIKTOK_RESOLVER_TIMEOUT_MS = 4500;

function extractTikTokId(value) {
  const text = String(value || "");
  const directId = text.trim().match(/^\d{8,25}$/);
  if (directId) return directId[0];
  const patterns = [
    /\/video\/(\d{8,25})/i,
    /\/v\/(\d{8,25})/i,
    /\/embed\/v2\/(\d{8,25})/i,
    /\/embed\/(\d{8,25})/i,
    /\/player\/v1\/(\d{8,25})/i,
    /[?&](?:item_id|video_id|aweme_id|awemeId)=(\d{8,25})/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function tikTokHostAllowed(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "tiktok.com" || host.endsWith(".tiktok.com");
}

async function resolveTikTokIdFromUrl(raw) {
  if (!/^https?:\/\//i.test(raw)) {
    const withScheme = `https://${raw}`;
    return resolveTikTokIdFromUrl(withScheme);
  }
  const input = new URL(raw);
  if (!tikTokHostAllowed(input.hostname)) throw new Error("Only tiktok.com links can be resolved.");
  const direct = extractTikTokId(input.pathname + input.search);
  if (direct) return direct;
  const res = await fetchWithTimeout(input.toString(), {
    headers: {
      "User-Agent": MOBILE_UA,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Referer": "https://www.tiktok.com/"
    },
    redirect: "follow"
  }, 6000);
  const finalUrl = res.url || input.toString();
  let finalHost = "";
  try { finalHost = new URL(finalUrl).hostname; } catch {}
  if (finalHost && !tikTokHostAllowed(finalHost)) throw new Error("The short link redirected outside TikTok.");
  let id = extractTikTokId(finalUrl);
  if (id) return id;
  const html = await res.text();
  const patterns = [
    /"aweme_id"\s*:\s*"(\d{8,25})"/,
    /"awemeId"\s*:\s*"(\d{8,25})"/,
    /"itemId"\s*:\s*"(\d{8,25})"/,
    /"item_id"\s*:\s*"(\d{8,25})"/,
    /"id"\s*:\s*"(\d{8,25})"/,
    /\/video\/(\d{8,25})/
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) { id = match[1]; break; }
  }
  if (!id) throw new Error("No video id was found in that TikTok link. Use a video URL instead of a profile or search link.");
  return id;
}

function normalizeTikTokMedia(value) {
  const s = String(value || "").trim();
  if (!s) return "";
  let out = s;
  if (out.startsWith("//")) out = `https:${out}`;
  if (out.startsWith("/")) out = `https://www.tikwm.com${out}`;
  if (!/^https:\/\//i.test(out)) return "";
  try {
    const u = new URL(out);
    const host = u.hostname.toLowerCase();
    if ((host === "tiktok.com" || host.endsWith(".tiktok.com")) && !/\.(?:mp4|webm|mov)$/i.test(u.pathname)) return "";
    return out;
  } catch { return ""; }
}

function tikTokResolverName(base) {
  const text = String(base || "");
  if (/tikwm/i.test(text)) return "TikWM";
  try { return new URL(text).hostname.replace(/^www\./, ""); } catch { return "Resolver"; }
}

function tikTokResolverBases() {
  const tiktok = catalog.tiktok || {};
  const list = Array.isArray(tiktok.apiBases) ? tiktok.apiBases.slice() : [];
  if (tiktok.apiBase) list.unshift(tiktok.apiBase);
  const out = [];
  for (const item of list) {
    const base = typeof item === "string" ? item.trim() : (item && typeof item.base === "string" ? item.base.trim() : "");
    if (!base || !/^https:\/\//i.test(base) || out.includes(base)) continue;
    out.push(base);
  }
  return out;
}

async function fetchTikTokResolver(base, target) {
  const res = await fetchWithTimeout(`${base}${encodeURIComponent(target)}`, {
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, TIKTOK_RESOLVER_TIMEOUT_MS);
  if (!res.ok) return null;
  const data = await res.json();
  const d = data && data.code === 0 ? data.data : null;
  if (!d) return null;
  const playUrl = normalizeTikTokMedia(d.play || d.wmplay || d.video || d.url || "");
  const hdUrl = normalizeTikTokMedia(d.hdplay || d.hd || "");
  if (!playUrl && !hdUrl) return null;
  const authorRaw = d.author && (d.author.unique_id ? `@${d.author.unique_id}` : d.author.nickname) || d.author;
  return {
    title: clampString(d.title || "", 300),
    author: clampString(authorRaw || "", 80),
    cover: normalizeTikTokMedia(d.cover || d.origin_cover || ""),
    playUrl,
    hdUrl,
    provider: `${tikTokResolverName(base)} mirror`
  };
}

async function handleTikTokResolve(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  let id = clampString(url.searchParams.get("id") || "", 30).trim();
  const raw = clampString(url.searchParams.get("url") || "", 500).trim();
  try {
    if (!/^\d{8,25}$/.test(id)) {
      if (!raw) return errorJson("Paste a TikTok video link first.", 400, "URL_REQUIRED");
      id = await resolveTikTokIdFromUrl(raw);
    }
  } catch (err) {
    return errorJson(err.message || "Could not resolve that TikTok link.", 422, "TIKTOK_RESOLVE_FAILED");
  }

  const cache = mem.tiktokResolve || (mem.tiktokResolve = new Map());
  const cached = cache.get(id);
  if (cached && Date.now() - cached.at < TIKTOK_RESOLVE_CACHE_MS) return json({ ...cached.value, cached: true });

  const target = `https://www.tiktok.com/video/${id}`;
  const playerBase = catalog.tiktok?.playerBase || "https://www.tiktok.com/player/v1/";
  const embedBase = catalog.tiktok?.embedBase || "https://www.tiktok.com/embed/v2/";
  const bases = tikTokResolverBases();
  const tasks = [
    fetchWithTimeout(`https://www.tiktok.com/oembed?url=${encodeURIComponent(target)}`, {
      headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA, "Referer": "https://www.tiktok.com/" }
    }, TIKTOK_RESOLVER_TIMEOUT_MS).then(res => res.ok ? res.json() : null).catch(() => null),
    ...bases.map(base => fetchTikTokResolver(base, target).catch(() => null))
  ];
  const settled = await Promise.allSettled(tasks);
  const oembed = settled[0] && settled[0].status === "fulfilled" ? settled[0].value : null;
  const resolved = settled.slice(1).map(item => item && item.status === "fulfilled" ? item.value : null).filter(Boolean);

  let meta = { title: "", author: "", cover: "", playUrl: "", hdUrl: "", provider: "TikTok" };
  if (oembed && !oembed.error) {
    meta.title = clampString(oembed.title || "", 300);
    meta.author = oembed.author_name ? clampString(`@${String(oembed.author_name).replace(/^@/, "")}`, 80) : "";
    meta.cover = normalizeTikTokMedia(oembed.thumbnail_url || "");
    if (meta.title || meta.author || meta.cover) meta.provider = "TikTok oEmbed";
  }
  const usedProviders = [];
  if (meta.provider === "TikTok oEmbed") usedProviders.push("TikTok oEmbed");
  for (const item of resolved) {
    if (!meta.playUrl && !meta.hdUrl) {
      meta.playUrl = item.playUrl || "";
      meta.hdUrl = item.hdUrl || "";
      if (meta.playUrl || meta.hdUrl) usedProviders.push(item.provider);
    }
    if (!meta.title && item.title) meta.title = item.title;
    if (!meta.author && item.author) meta.author = item.author;
    if (!meta.cover && item.cover) meta.cover = item.cover;
  }
  if (usedProviders.length) meta.provider = usedProviders.join(" + ");

  const payload = {
    ok: true,
    id,
    watchUrl: target,
    playerUrl: `${playerBase}${id}?music_info=1&description=1&autoplay=0`,
    embedUrl: `${embedBase}${id}`,
    title: meta.title || "TikTok video",
    author: meta.author || "",
    cover: meta.cover || "",
    playUrl: meta.playUrl || "",
    hdUrl: meta.hdUrl || "",
    provider: meta.provider
  };
  cache.set(id, { at: Date.now(), value: payload });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return json(payload);
}


/* ---------- Web proxy (iframe-compatible, header stripping, URL rewriting) ---------- */

const STRIP_RESPONSE_HEADERS = new Set([
  "x-frame-options", "content-security-policy", "content-security-policy-report-only",
  "cross-origin-opener-policy", "cross-origin-embedder-policy", "cross-origin-resource-policy",
  "permissions-policy", "strict-transport-security", "set-cookie", "set-cookie2",
  "content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive",
  "proxy-authenticate", "proxy-authorization", "upgrade", "te", "trailer"
]);

function isPrivateIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some(p => !/^\d{1,3}$/.test(p))) return false;
  const n = parts.map(Number);
  if (n.some(v => v < 0 || v > 255)) return false;
  const [a, b, c] = n;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0 && c === 113);
}

function ipv6Groups(hostname) {
  let host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  const zone = host.indexOf("%");
  if (zone >= 0) host = host.slice(0, zone);
  if (!host.includes(":")) return null;
  const halves = host.split("::");
  if (halves.length > 2) return null;
  const parse = (part) => {
    if (!part) return [];
    const out = [];
    for (const piece of part.split(":")) {
      if (piece.includes(".")) {
        const v4 = piece.split(".").map(Number);
        if (v4.length !== 4 || v4.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return null;
        out.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(piece)) return null;
      out.push(parseInt(piece, 16));
    }
    return out;
  };
  const left = parse(halves[0]);
  const right = halves.length === 2 ? parse(halves[1]) : null;
  if (!left || (halves.length === 2 && !right)) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const zeros = 8 - left.length - right.length;
  if (zeros < 1) return null;
  return [...left, ...Array(zeros).fill(0), ...right];
}

function isPrivateIpv6(hostname) {
  const groups = ipv6Groups(hostname);
  if (!groups) return false;
  const [a, b] = groups;
  if (groups.every(n => n === 0)) return true;
  if (groups.slice(0, 7).every(n => n === 0) && groups[7] === 1) return true;
  const embedded = () => isPrivateIpv4(`${groups[6] >> 8}.${groups[6] & 255}.${groups[7] >> 8}.${groups[7] & 255}`);
  if (groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 0xffff) return embedded();
  if (a === 0x64 && b === 0xff9b && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 0) return embedded();
  if (a === 0x2002) return true;
  if ((a & 0xfe00) === 0xfc00) return true;
  if ((a & 0xffc0) === 0xfe80 || (a & 0xffc0) === 0xfec0) return true;
  if ((a & 0xff00) === 0xff00) return true;
  if (a === 0x2001 && (b === 0x0db8 || b === 0x0002 || b === 0x0000)) return true;
  if (a === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) return true;
  return false;
}

function isPrivateHostname(hostname) {
  let host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".localdomain") || host.endsWith(".internal") || host.endsWith(".intranet") ||
      host.endsWith(".home.arpa") || host.endsWith(".lan") || host.endsWith(".test") ||
      host.endsWith(".invalid") || host.endsWith(".corp") || host.endsWith(".private") ||
      host === "metadata.google.internal" || host === "metadata.goog" || host === "instance-data") return true;
  if (host.includes(":")) return isPrivateIpv6(host);
  if (/^\d+(\.\d+){3}$/.test(host)) return isPrivateIpv4(host);
  const dashed = host.match(/^(\d{1,3})-(\d{1,3})-(\d{1,3})-(\d{1,3})\.(?:sslip|nip|xip)\.io$/);
  if (dashed) return isPrivateIpv4(dashed.slice(1, 5).join("."));
  const dotted = host.match(/^((?:\d{1,3}\.){3}\d{1,3})\.(?:nip|xip)\.io$/);
  if (dotted) return isPrivateIpv4(dotted[1]);
  if (!host.includes(".")) return true;
  return false;
}

function validateProxyTarget(raw) {
  if (!raw) return { ok: false, error: "Missing url parameter." };
  let target;
  try { target = new URL(raw); } catch { return { ok: false, error: "That is not a valid URL." }; }
  if (!/^https?:$/.test(target.protocol)) return { ok: false, error: "Only http and https pages are allowed (no file:// or other schemes)." };
  if (target.username || target.password) return { ok: false, error: "URLs with embedded credentials are not allowed." };
  if (target.port && !["80", "443", "8080", "8443"].includes(target.port)) return { ok: false, error: "Only standard web ports are allowed." };
  if (isPrivateHostname(target.hostname)) return { ok: false, error: "Private, local, and internal network addresses are blocked." };
  if (target.href.length > 3000) return { ok: false, error: "That URL is too long." };
  return { ok: true, target };
}

function isSafePublicUrl(raw) {
  const check = validateProxyTarget(raw);
  return check.ok ? check.target : null;
}

function proxyUrlFor(ctx, absoluteUrl) {
  return `${ctx.origin}/api/proxy?url=${encodeURIComponent(absoluteUrl)}&pt=${encodeURIComponent(ctx.pt)}&ua=${ctx.ua}${ctx.cloak ? "&cloak=1" : ""}`;
}

function rewriteUrlValue(value, baseUrl, ctx) {
  const raw = String(value == null ? "" : value).trim();
  if (!raw || /^(?:data:|blob:|javascript:|mailto:|tel:|about:|#)/i.test(raw)) return value;
  if (raw.startsWith(`${ctx.origin}/api/proxy?`)) return value;
  try {
    const absolute = new URL(raw, baseUrl).href;
    if (!/^https?:/i.test(absolute)) return value;
    return proxyUrlFor(ctx, absolute);
  } catch { return value; }
}

function rewriteCssUrls(css, baseUrl, ctx) {
  let out = String(css || "").replace(/@import\s+(['"])([^'"]+)\1/gi, (match, quote, href) => {
    return `@import ${quote}${rewriteUrlValue(href, baseUrl, ctx)}${quote}`;
  });
  out = out.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, quote, href) => {
    const next = rewriteUrlValue(href.trim(), baseUrl, ctx);
    return `url(${quote}${next}${quote})`;
  });
  return out;
}

function rewriteSrcset(value, baseUrl, ctx) {
  const raw = String(value || "").trim();
  if (!raw) return raw;
  if (raw.startsWith("data:")) return raw;
  return raw.split(",").map(part => {
    const bits = part.trim().split(/\s+/);
    if (!bits[0]) return part;
    bits[0] = rewriteUrlValue(bits[0], baseUrl, ctx);
    return bits.join(" ");
  }).join(", ");
}

/* ---------- Proxy helpers: ad blocking, edge cache, redirects, relay ---------- */

function isAdBlockHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (!host) return false;
  for (const blocker of AD_BLOCK_HOSTS) {
    if (host === blocker || host.endsWith(`.${blocker}`)) return true;
  }
  return false;
}

function isAdBlockUrl(raw) {
  try {
    const u = new URL(String(raw), "https://example.invalid/");
    return /^https?:$/.test(u.protocol) && isAdBlockHost(u.hostname);
  } catch { return false; }
}

function edgeCache() {
  try {
    return typeof caches !== "undefined" && caches && caches.default ? caches.default : null;
  } catch { return null; }
}

const PROXY_STATIC_EXT_RE = /\.(?:m?js|jsx|css|png|jpe?g|gif|webp|svg|ico|avif|bmp|woff2?|ttf|otf|eot|mp4|webm|ogg|ogv|mp3|wav|m4a|flac|aac|pdf|wasm)$/i;

function isCommonStaticUrl(targetUrl) {
  try {
    return PROXY_STATIC_EXT_RE.test(new URL(targetUrl).pathname);
  } catch { return false; }
}

function isHashedStaticUrl(targetUrl) {
  try {
    const u = new URL(targetUrl);
    if (!PROXY_STATIC_EXT_RE.test(u.pathname)) return false;
    const name = u.pathname.slice(u.pathname.lastIndexOf("/") + 1).replace(/\.[^.]+$/, "");
    if (!name) return false;
    if (/[.-][0-9a-f]{8,}$/i.test(name)) return true;
    const tail = name.split(/[._-]/).pop() || "";
    return tail.length >= 12 && /[a-z]/i.test(tail) && /\d/.test(tail);
  } catch { return false; }
}

function upstreamCacheAllowed(response) {
  const cc = (response.headers.get("cache-control") || "").toLowerCase();
  if (!cc) return false;
  if (/(?:^|,)\s*(?:no-store|private|no-cache|must-revalidate)(?:\s*=|\s*,|$)/.test(cc)) return false;
  if (/max-age\s*=\s*0(?:\D|$)/.test(cc)) return false;
  return true;
}

function proxyCacheKey(origin, targetUrl, uaMode) {
  return `${origin}${PROXY_CACHE_PATH}${encodeURIComponent(targetUrl)}?ua=${encodeURIComponent(uaMode)}`;
}

function proxyRequestCacheable(request) {
  if (String(request.method || "GET").toUpperCase() !== "GET") return false;
  if (request.headers.get("Range") || request.headers.get("Authorization") || request.headers.get("Cookie")) return false;
  return true;
}

function proxyCacheHitResponse(hit) {
  const headers = new Headers(hit.headers);
  headers.set("X-Portal-Cache", "HIT");
  headers.set("X-Portal-Proxy", "1");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers });
}

async function storeProxyCache(cache, cacheKey, response, targetUrl) {
  if (!cache || !cacheKey || !response) return;
  if (response.status !== 200) return;
  try {
    if (response.headers.get("Set-Cookie")) return;
    const type = (response.headers.get("Content-Type") || "").toLowerCase();
    if (type.includes("text/html") || type.includes("application/xhtml")) return;
    if (!isCommonStaticUrl(targetUrl) && !upstreamCacheAllowed(response)) return;
    const maxAge = isHashedStaticUrl(targetUrl) ? 3600 : 300;
    const headers = new Headers(response.headers);
    headers.delete("Set-Cookie");
    headers.delete("X-Portal-Cache");
    headers.set("X-Portal-Proxy", "1");
    headers.set("Cache-Control", `public, max-age=${maxAge}`);
    const copy = new Response(response.clone().body, { status: 200, headers });
    await cache.put(new Request(cacheKey), copy);
  } catch {}
}

async function readLimitedBody(request, limit = PROXY_BODY_LIMIT) {
  if (!request.body) {
    try {
      const buf = await request.arrayBuffer();
      if (buf && buf.byteLength > limit) return { ok: false, size: buf.byteLength };
      return { ok: true, body: buf || new ArrayBuffer(0) };
    } catch { return { ok: true, body: new ArrayBuffer(0) }; }
  }
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  let failed = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength) {
        total += value.byteLength;
        if (total > limit) {
          try { await reader.cancel(); } catch {}
          return { ok: false, size: total };
        }
        chunks.push(value);
      }
    }
  } catch { failed = true; }
  if (!failed) {
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength; }
    return { ok: true, body: out.buffer };
  }
  const out = new Uint8Array(Math.min(total, limit));
  let offset = 0;
  for (const chunk of chunks) {
    if (offset + chunk.byteLength > out.length) break;
    out.set(chunk, offset); offset += chunk.byteLength;
  }
  return { ok: true, body: out.buffer };
}

function isDocumentRequest(request) {
  const dest = (request.headers.get("Sec-Fetch-Dest") || "").toLowerCase();
  const mode = (request.headers.get("Sec-Fetch-Mode") || "").toLowerCase();
  if (dest === "document" || dest === "iframe" || dest === "frame" || dest === "fencedframe") return true;
  if (mode === "navigate") return true;
  if (!dest && !mode) {
    const accept = (request.headers.get("Accept") || "").toLowerCase();
    return accept.includes("text/html") || accept.includes("application/xhtml");
  }
  return false;
}

function proxyRedirectUnwrap(locationUrl, origin) {
  try {
    const u = new URL(locationUrl);
    if (u.origin !== origin) return null;
    if (u.pathname === "/api/proxy") {
      return { kind: "unwrap", inner: u.searchParams.get("url") || "" };
    }
    if (u.pathname === "/api" || u.pathname.startsWith("/api/")) return { kind: "self" };
  } catch {}
  return null;
}

function isProxyRedirectStatus(status) {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

async function fetchProxyUpstream(target, method, headers, body, origin) {
  let current = target;
  let currentHeaders = headers;
  let currentMethod = method;
  let currentBody = body;
  let redirects = 0;
  const visited = new Set([current.href]);
  while (true) {
    let response;
    try {
      response = await fetchWithTimeout(current.href, {
        method: currentMethod,
        headers: currentHeaders,
        body: currentMethod === "POST" ? currentBody : undefined,
        redirect: "manual"
      }, PROXY_UPSTREAM_TIMEOUT_MS);
    } catch (err) {
      const timedOut = Boolean(err && (err.name === "AbortError" || /abort|timeout/i.test(String(err.message || ""))));
      return { error: "network", timedOut, url: current };
    }
    if (!isProxyRedirectStatus(response.status)) {
      return { response, finalUrl: current, redirects };
    }
    const location = response.headers.get("location");
    try { if (response.body) await response.body.cancel(); } catch {}
    if (!location) return { response, finalUrl: current, redirects };
    redirects += 1;
    if (redirects > PROXY_MAX_REDIRECTS) return { error: "redirect-loop", message: "That page redirected too many times." };
    let nextUrl;
    try { nextUrl = new URL(location, current.href); } catch { return { error: "bad-redirect", message: "That page sent an invalid redirect." }; }
    if (nextUrl.origin === origin) {
      const unwrap = proxyRedirectUnwrap(nextUrl.href, origin);
      if (unwrap && unwrap.kind === "unwrap") {
        const inner = validateProxyTarget(unwrap.inner);
        if (!inner.ok) return { error: "blocked-redirect", message: inner.error || "That redirect points to an address Nexus cannot open." };
        nextUrl = inner.target;
      } else {
        return { error: "redirect-loop", message: "That page redirected back to Nexus in a loop." };
      }
    }
    if (!/^https?:$/.test(nextUrl.protocol)) return { error: "blocked-redirect", message: "That page redirected to a non-web address." };
    const nextCheck = validateProxyTarget(nextUrl.href);
    if (!nextCheck.ok) return { error: "blocked-redirect", message: nextCheck.error };
    nextUrl = nextCheck.target;
    if (visited.has(nextUrl.href)) return { error: "redirect-loop", message: "That page redirected in a loop." };
    visited.add(nextUrl.href);
    currentHeaders = new Headers(currentHeaders);
    currentHeaders.set("Referer", current.href);
    if (currentMethod === "POST" && nextUrl.origin !== current.origin) currentHeaders.set("Origin", nextUrl.origin);
    if (response.status === 303 || ((response.status === 301 || response.status === 302) && currentMethod === "POST")) {
      if (currentMethod === "POST") {
        currentMethod = "GET";
        currentBody = undefined;
        currentHeaders.delete("Content-Type");
        currentHeaders.delete("Content-Length");
      }
    }
    current = nextUrl;
  }
}

function backupRelayUrl(targetHref) {
  const entry = (catalog.proxies || []).find(p => p && p.id === "backup");
  const base = entry && typeof entry.base === "string" && /^https:\/\//i.test(entry.base)
    ? entry.base
    : "https://proxy.cors.dev/?url=";
  if (base.includes("{url}")) return base.replaceAll("{url}", encodeURIComponent(targetHref));
  if (base.includes("{raw}")) return base.replaceAll("{raw}", targetHref);
  if (/[?&]url=$/i.test(base)) return `${base}${encodeURIComponent(targetHref)}`;
  return `${base}${base.includes("?") ? "&" : "?"}url=${encodeURIComponent(targetHref)}`;
}

async function fetchBackupRelay(target) {
  return fetchWithTimeout(backupRelayUrl(target.href), {
    method: "GET",
    redirect: "follow",
    headers: {
      "User-Agent": DESKTOP_UA,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    }
  }, PROXY_BACKUP_TIMEOUT_MS);
}

function proxyPatchScript(ctx) {
  const proxyPrefix = `${ctx.origin}/api/proxy?url=`;
  const tail = `&pt=${encodeURIComponent(ctx.pt)}&ua=${ctx.ua}${ctx.cloak ? "&cloak=1" : ""}`;
  const upstream = ctx.targetUrl;
  const upstreamOrigin = ctx.targetOrigin;
  const pageUrl = ctx.pageUrl || ctx.targetUrl;
  const script = `(function(){try{
var PX=${JSON.stringify(proxyPrefix)},TAIL=${JSON.stringify(tail)},UP=${JSON.stringify(upstream)},UPO=${JSON.stringify(upstreamOrigin)},PAGE=${JSON.stringify(pageUrl)},CLOAK=${ctx.cloak ? "true" : "false"};
var ADH=${JSON.stringify(AD_BLOCK_HOSTS)};
function tell(){try{if(window.parent&&window.parent!==window)window.parent.postMessage({type:"nexus-cloak",url:PAGE},window.location.origin);}catch(e){}}
function adHost(u){try{var h=new URL(String(u),document.baseURI).hostname.toLowerCase();for(var i=0;i<ADH.length;i++){var d=ADH[i];if(h===d||h.slice(-d.length-1)==="."+d)return true;}}catch(e){}return false;}
var VU=null;try{VU=new URL(PAGE);}catch(e){}
try{if(VU&&window.location.origin!==VU.origin&&window.location.pathname.indexOf("/api/proxy")===0){var want=(VU.pathname+VU.search+VU.hash)||"/";history.replaceState(history.state,"",want);}}catch(e){}
function toProxy(u,base){try{var raw=String(u);if(!raw||/^(?:data:|blob:|javascript:|mailto:|tel:|about:|#)/i.test(raw))return u;var abs=new URL(raw,base||document.baseURI).href;if(abs.indexOf(PX)===0)return abs;var o=new URL(abs);if(o.protocol!=="http:"&&o.protocol!=="https:")return u;if(CLOAK)return PX+encodeURIComponent(abs)+TAIL;if(o.origin===UPO)return PX+encodeURIComponent(abs)+TAIL;if(o.origin===window.location.origin&&o.pathname.indexOf("/api/")!==0){return PX+encodeURIComponent(UPO+o.pathname+o.search+o.hash)+TAIL;}return abs;}catch(e){return u;}}
function toLocal(u){try{var raw=String(u);if(!raw)return u;var abs=new URL(raw,document.baseURI).href;if(abs.indexOf(PX)===0)return u;var o=new URL(abs);if(o.protocol!=="http:"&&o.protocol!=="https:")return u;if(CLOAK)return (o.pathname+o.search+o.hash)||"/";if(o.origin===UPO)return window.location.origin+o.pathname+o.search+o.hash;return abs;}catch(e){return u;}}
var lastClick=0;
document.addEventListener("mousedown",function(ev){try{if(ev.isTrusted)lastClick=Date.now();}catch(e){}},true);
document.addEventListener("click",function(ev){try{if(ev.isTrusted)lastClick=Date.now();}catch(e){}},true);
function trusted(){return Date.now()-lastClick<1200;}
var of=window.fetch;if(of){window.fetch=function(input,init){try{var u="",isReq=false;if(typeof input==="string"||input instanceof URL){u=String(input);}else if(input&&input.url){u=input.url;isReq=true;}if(u){if(adHost(u)){return Promise.resolve(new Response("",{status:200,statusText:"OK",headers:{"Content-Type":"text/plain"}}));}var next=toProxy(u,document.baseURI);if(isReq){if(next!==input.url)input=new Request(next,input);}else input=next;}}catch(e){}return of.call(this,input,init);};}
var ox=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url){try{if(adHost(url)){arguments[1]="data:text/plain,";}else{arguments[1]=toProxy(String(url),document.baseURI);}}catch(e){}return ox.apply(this,arguments);};
try{if(navigator.sendBeacon){var ob=navigator.sendBeacon;navigator.sendBeacon=function(url,data){try{var raw=String(url);if(adHost(raw))return true;return ob.call(navigator,toProxy(raw,document.baseURI),data);}catch(e){return false;}};}}catch(e){}
try{if(window.EventSource){var OE=window.EventSource;window.EventSource=function(url,cfg){try{var raw=String(url);if(adHost(raw))return new OE("data:text/plain,",cfg);return new OE(toProxy(raw,document.baseURI),cfg);}catch(e){return new OE(raw,cfg);}};window.EventSource.prototype=OE.prototype;}}catch(e){}
var ow=window.open;if(ow){window.open=function(url){try{if(!url)return null;var abs;try{abs=new URL(String(url),document.baseURI).href;}catch(e){abs=String(url);}if(adHost(abs))return null;if(!/^https?:/i.test(abs))return null;if(!trusted())return null;window.location.href=toProxy(abs,document.baseURI);return window;}catch(e){return null;}};}
try{var hp=history.pushState,hr=history.replaceState;if(hp)history.pushState=function(state,title,url){try{if(url!=null)url=toLocal(url);}catch(e){}return hp.call(this,state,title,url);};if(hr)history.replaceState=function(state,title,url){try{if(url!=null)url=toLocal(url);}catch(e){}return hr.call(this,state,title,url);};}catch(e){}
function fixLinks(root){try{var doc=root||document;var as=doc.querySelectorAll?doc.querySelectorAll("a[target],a[rel]"):[];for(var i=0;i<as.length;i++){var a=as[i];var t=(a.getAttribute("target")||"").toLowerCase();if(t&&t!=="_self"&&t!=="_top"&&t!=="_parent"){a.removeAttribute("target");}var rel=a.getAttribute("rel");if(rel){var kept=rel.split(/\\s+/).filter(function(x){var l=x.toLowerCase();return l!=="noopener"&&l!=="noreferrer";}).join(" ");if(kept)a.setAttribute("rel",kept);else a.removeAttribute("rel");}}}catch(e){}}
try{document.addEventListener("click",function(ev){try{if(ev.defaultPrevented||ev.button===1||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;var a=ev.target&&ev.target.closest?ev.target.closest("a[href]"):null;if(!a)return;var raw=a.getAttribute("href");if(!raw)return;if(/^(javascript:|mailto:|tel:|#)/i.test(raw))return;var abs;try{abs=new URL(raw,document.baseURI).href;}catch(e){return;}if(!/^https?:/i.test(abs))return;if(adHost(abs)){ev.preventDefault();return;}var tgt=(a.getAttribute("target")||"").toLowerCase();var rel=(a.getAttribute("rel")||"").toLowerCase();var same=CLOAK||tgt==="_blank"||tgt==="_new"||tgt==="_top"||tgt==="_parent"||/(^|\\s)noopener(\\s|$)/.test(rel);if(!same)return;ev.preventDefault();window.location.href=toProxy(abs,document.baseURI);}catch(e){}},true);}catch(e){}
try{document.addEventListener("submit",function(ev){try{var f=ev.target;if(!f||String(f.tagName||"").toLowerCase()!=="form")return;if(String(f.getAttribute("method")||"get").toLowerCase()!=="get")return;var act=f.getAttribute("action"),ups="";if(act){var au=new URL(act,document.baseURI);if(String(au.pathname).indexOf("/api/proxy")===0&&au.searchParams&&au.searchParams.get("url"))ups=au.searchParams.get("url");else if(au.protocol==="http:"||au.protocol==="https:")ups=au.href;}if(!ups)ups=PAGE;var params=new URLSearchParams();try{new FormData(f).forEach(function(v,k){if(typeof v==="string")params.append(k,v);});}catch(e2){}var clean=ups.split("#")[0];var q=params.toString();if(q)clean+=(clean.indexOf("?")>=0?"&":"?")+q;ev.preventDefault();window.location.href=toProxy(clean,document.baseURI);}catch(e){}},true);}catch(e){}
var oa=window.HTMLAnchorElement&&HTMLAnchorElement.prototype;if(oa){var oc=oa.click;oa.click=function(){try{var href=this.getAttribute("href");if(href&&!/^(javascript:|mailto:|tel:|#)/i.test(href))this.setAttribute("href",toProxy(href,document.baseURI));}catch(e){}return oc.apply(this,arguments);};}
var navBusy=false;function cloakLeave(){try{if(window.parent&&window.parent!==window)window.parent.postMessage({type:"nexus-cloak-leave",url:String(window.location.href)},window.location.origin);}catch(e){}}try{window.addEventListener("beforeunload",cloakLeave);window.addEventListener("pagehide",cloakLeave);}catch(e){}
try{if(window.navigation&&window.navigation.addEventListener){window.navigation.addEventListener("navigate",function(nv){try{if(navBusy)return;if(nv.hashChange||nv.downloadRequest)return;if(nv.formData&&(!nv.formData.method||String(nv.formData.method).toLowerCase()!=="get"))return;if(!nv.cancelable)return;var dest=nv.destination&&nv.destination.url?String(nv.destination.url):"";if(!dest||dest.indexOf(PX)===0||!/^https?:/i.test(dest))return;if(adHost(dest)){nv.preventDefault();return;}navBusy=true;nv.preventDefault();window.location.href=toProxy(dest,document.baseURI);setTimeout(function(){navBusy=false;},900);}catch(err){}});}}catch(e){}
try{var LP=window.Location&&Location.prototype;if(LP){if(typeof LP.assign==="function"&&!LP.assign.__nx){var oAs=LP.assign;var nAs=function(u){try{if(!navBusy&&u!=null){var absA=new URL(String(u),document.baseURI).href;if(/^https?:/i.test(absA)&&absA.indexOf(PX)!==0&&!adHost(absA))return oAs.call(window.location,toProxy(absA,document.baseURI));}}catch(e2){}return oAs.apply(this,arguments);};nAs.__nx=true;LP.assign=nAs;}if(typeof LP.replace==="function"&&!LP.replace.__nx){var oRp=LP.replace;var nRp=function(u){try{if(!navBusy&&u!=null){var absR=new URL(String(u),document.baseURI).href;if(/^https?:/i.test(absR)&&absR.indexOf(PX)!==0&&!adHost(absR))return oRp.call(window.location,toProxy(absR,document.baseURI));}}catch(e2){}return oRp.apply(this,arguments);};nRp.__nx=true;LP.replace=nRp;}}}catch(e){}
function boot(){fixLinks();setTimeout(fixLinks,600);setTimeout(fixLinks,2000);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
tell();
}catch(e){}})();`;
  return `<script>${script}</script>`;
}

function decodeAttrEntities(value) {
  return String(value || "").replace(/&amp;/gi, "&").replace(/&#38;/g, "&").replace(/&#x26;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;/g, "'");
}
function rewriteAttrUrl(value, baseUrl, ctx) {
  const decoded = decodeAttrEntities(value);
  if (!decoded) return value;
  const next = rewriteUrlValue(decoded, baseUrl, ctx);
  return next === decoded ? value : next.replace(/&/g, "&amp;");
}
function rewriteHtmlDocument(html, targetUrl, ctx) {
  let out = String(html || "");
  out = out.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "");
  let base = targetUrl;
  const baseMatch = out.match(/<base\b[^>]*\bhref\s*=\s*["']([^"']*)["'][^>]*>/i);
  if (baseMatch && baseMatch[1]) {
    try {
      const resolved = new URL(decodeAttrEntities(baseMatch[1]), targetUrl);
      if (/^https?:$/.test(resolved.protocol) && !isPrivateHostname(resolved.hostname)) base = resolved.href;
    } catch {}
  }
  out = out.replace(/<base\b[^>]*>/gi, "");
  out = out.replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");

  // Neutralize ad and tracker script/img/iframe tags before their URLs get rewritten.
  out = out.replace(/<(script|img|iframe)\b[^>]*>/gi, tag => {
    if (!/\bsrc\s*=/i.test(tag)) return tag;
    return tag.replace(/(\bsrc\s*=\s*)(?:"([^"]*)"|'([^']*)')/i, (whole, prefix, dq, sq) => {
      const raw = dq !== undefined ? dq : sq;
      let abs;
      try { abs = new URL(decodeAttrEntities(raw), base).href; } catch { return whole; }
      if (!isAdBlockUrl(abs)) return whole;
      const lower = tag.toLowerCase();
      const replacement = /^<script\b/.test(lower) ? AD_BLOCK_SCRIPT_URL : (/^<img\b/.test(lower) ? AD_BLOCK_IMAGE_URL : "about:blank");
      return `${prefix}"${replacement}"`;
    });
  });

  out = out.replace(/\b(srcset|data-srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (match, attr, dq, sq) => {
    const quote = dq !== undefined ? '"' : "'";
    const raw = dq !== undefined ? dq : sq;
    const value = /^data-/i.test(attr) ? decodeAttrEntities(raw) : raw;
    return `${attr}=${quote}${rewriteSrcset(value, base, ctx)}${quote}`;
  });
  const urlAttrs = "src|href|action|formaction|poster|background|data|cite|longdesc|manifest|data-src|data-href|data-url|data-original|data-lazy-src|data-original-src|data-image|data-bg|data-background|data-background-image";
  out = out.replace(new RegExp(`\\b(${urlAttrs})\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "gi"), (match, attr, dq, sq) => {
    const quote = dq !== undefined ? '"' : "'";
    const value = dq !== undefined ? dq : sq;
    return `${attr}=${quote}${rewriteAttrUrl(value, base, ctx)}${quote}`;
  });
  out = out.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi, tag => tag.replace(/\bcontent\s*=\s*(["'])([^"']*)\1/i, (whole, quote, value) => {
    const match = value.match(/^(\s*[\d.]+\s*;\s*url\s*=\s*)(['"]?)([^'"]+)\2(.*)$/i);
    if (!match) return whole;
    return `content=${quote}${match[1]}${match[2]}${rewriteUrlValue(decodeAttrEntities(match[3]), base, ctx)}${match[4]}${quote}`;
  }));
  out = out.replace(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (match, dq, sq) => {
    const quote = dq !== undefined ? '"' : "'";
    const value = dq !== undefined ? dq : sq;
    return `style=${quote}${rewriteCssUrls(decodeAttrEntities(value), base, ctx)}${quote}`;
  });
  out = out.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (match, open, css, close) => {
    return `${open}${rewriteCssUrls(css, base, ctx)}${close}`;
  });

  const injection = `<style id="nx-adblock-css">${AD_BLOCK_CSS}</style><base href="${String(base).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">${proxyPatchScript({ ...ctx, targetUrl: base, pageUrl: targetUrl, targetOrigin: (() => { try { return new URL(base).origin; } catch { return ctx.targetOrigin; } })() })}`;
  if (/<head[^>]*>/i.test(out)) out = out.replace(/<head[^>]*>/i, match => `${match}${injection}`);
  else if (/<html[^>]*>/i.test(out)) out = out.replace(/<html[^>]*>/i, match => `${match}<head>${injection}</head>`);
  else out = `${injection}${out}`;
  return out;
}

function upstreamHeadersFor(request, target, ctx) {
  const headers = new Headers();
  headers.set("User-Agent", ctx.ua === "mobile" ? MOBILE_UA : DESKTOP_UA);
  const incomingAccept = request.headers.get("Accept");
  if (incomingAccept && !/text\/html/i.test(incomingAccept)) headers.set("Accept", incomingAccept);
  else headers.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8");
  headers.set("Accept-Language", request.headers.get("Accept-Language") || "en-US,en;q=0.9");
  const range = request.headers.get("Range");
  if (range) headers.set("Range", range);
  const cacheControl = request.headers.get("Cache-Control");
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  const ifNoneMatch = request.headers.get("If-None-Match");
  if (ifNoneMatch) headers.set("If-None-Match", ifNoneMatch);
  const ifModifiedSince = request.headers.get("If-Modified-Since");
  if (ifModifiedSince) headers.set("If-Modified-Since", ifModifiedSince);
  const skipIncoming = new Set([
    "host", "cookie", "content-length", "connection", "accept-encoding", "origin", "referer",
    "user-agent", "accept-language", "accept", "range", "cache-control", "if-none-match", "if-modified-since",
    "priority", "pragma", "dnt", "upgrade-insecure-requests", "cdn-loop", "cdntime"
  ]);
  try {
    for (const [key, value] of request.headers.entries()) {
      const lower = key.toLowerCase();
      if (skipIncoming.has(lower) || lower.startsWith("cf-")) continue;
      if (lower.startsWith("x-portal-")) continue;
      if (value.length > 4096) continue;
      headers.set(key, value);
    }
  } catch {}
  headers.set("Upgrade-Insecure-Requests", "1");

  let referer = `${target.origin}/`;
  const incomingReferer = request.headers.get("Referer");
  if (incomingReferer) {
    try {
      const ref = new URL(incomingReferer);
      const upstreamRef = ref.searchParams.get("url");
      if (upstreamRef) referer = upstreamRef;
      else if (/^https?:$/.test(ref.protocol)) referer = ref.href;
    } catch {}
  }
  headers.set("Referer", referer);
  if (request.method === "POST") headers.set("Origin", target.origin);
  return headers;
}

function proxyPassthroughHeaders(upstreamHeaders, rewritten = false) {
  const out = new Headers();
  const hadEncoding = Boolean(upstreamHeaders.get("content-encoding"));
  for (const [key, value] of upstreamHeaders.entries()) {
    const lower = key.toLowerCase();
    if (lower === "content-length") { if (!rewritten && !hadEncoding) out.set(key, value); continue; }
    if (STRIP_RESPONSE_HEADERS.has(lower)) continue;
    out.set(key, value);
  }
  out.set("X-Portal-Proxy", "1");
  out.set("Cache-Control", "no-store");
  out.set("Access-Control-Allow-Origin", "*");
  out.set("X-Content-Type-Options", "nosniff");
  return out;
}

function proxyMessagePage(title, message, statusWord = "", extra = {}) {
  const esc = (s) => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const actions = [];
  if (extra.retryUrl) actions.push(`<a class="btn" href="${esc(extra.retryUrl)}">Try again</a>`);
  if (extra.originalUrl) actions.push(`<a class="btn btn-ghost" href="${esc(extra.originalUrl)}" rel="noopener">Open original site</a>`);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>html,body{margin:0;height:100%;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#fff;color:#111827}.wrap{min-height:100%;display:flex;align-items:center;justify-content:center;padding:28px;box-sizing:border-box;text-align:center}.card{max-width:460px}.mark{width:44px;height:44px;border-radius:13px;background:linear-gradient(135deg,#fb923c,#ea580c);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:20px;margin-bottom:16px}h1{font-size:22px;letter-spacing:-.03em;margin:0 0 8px}p{font-size:14px;line-height:1.65;color:#6b7280;margin:0}small{display:block;margin-top:14px;color:#9ca3af;font-size:12px}.actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:16px}.btn{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 14px;border-radius:10px;background:#111827;color:#fff;font-size:13px;font-weight:600;text-decoration:none}.btn-ghost{background:#fff;color:#111827;border:1px solid #e5e7eb}.path-note{margin-top:12px;font-size:11.5px;color:#9ca3af}</style></head><body><div class="wrap"><div class="card"><div class="mark">P</div><h1>${esc(title)}</h1><p>${esc(message)}</p>${actions.length ? `<div class="actions">${actions.join("")}</div>` : ""}${statusWord ? `<small>${esc(statusWord)}</small>` : ""}${extra.pathLabel ? `<div class="path-note">${esc(extra.pathLabel)}</div>` : ""}</div></div></body></html>`;
}

function isTikTokHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "tiktok.com" || host.endsWith(".tiktok.com");
}
function mergeCookieHeader(...sources) {
  const jar = new Map();
  for (const source of sources) {
    for (const part of String(source || "").split(";")) {
      const item = part.trim();
      const idx = item.indexOf("=");
      if (idx < 1) continue;
      const name = item.slice(0, idx).trim();
      const value = item.slice(idx + 1).trim();
      if (!name || name.length > 64 || value.length > 4096) continue;
      jar.set(name, value);
    }
  }
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}
function cookiesFromSetCookie(list) {
  const out = {};
  const items = Array.isArray(list) ? list : [list];
  for (const rawLine of items) {
    const text = String(rawLine || "");
    // Some runtimes join several Set-Cookie headers with commas; split only where a new cookie name starts.
    const parts = text.split(/,(?=\s*[A-Za-z0-9!#$%&'*+.^_`|~-]+=)/);
    for (const line of parts) {
      const first = line.split(";")[0];
      const idx = first.indexOf("=");
      if (idx < 1) continue;
      const name = first.slice(0, idx).trim();
      const value = first.slice(idx + 1).trim();
      if (name && name.length <= 64 && value.length <= 4096) out[name] = value;
    }
  }
  return out;
}
async function getTikTokCookieJar(env) {
  if (mem.tiktokCookies && typeof mem.tiktokCookies === "object") return mem.tiktokCookies;
  const cached = await kvGetJson(env, "tiktok:cookies");
  mem.tiktokCookies = cached && typeof cached === "object" ? cached : {};
  return mem.tiktokCookies;
}
async function saveTikTokCookieJar(env, jar) {
  mem.tiktokCookies = jar;
  await kvPut(env, "tiktok:cookies", JSON.stringify(jar), { expirationTtl: 7 * 24 * 3600 });
}

/* ---------- Internet Cloak: full-window proxied browser served by the Worker ---------- */

function cloakShellPage() {
  const css = `html,body{margin:0;height:100%;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#fff;color:#111827}
body{display:flex;flex-direction:column;min-height:100%}
.cloak-bar{display:flex;align-items:center;gap:4px;padding:6px 8px;background:#f9fafb;border-bottom:1px solid #e5e7eb;flex-wrap:wrap;position:sticky;top:0;z-index:10}
.cloak-btn,.cloak-go{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:30px;padding:0 9px;border:1px solid #e5e7eb;border-radius:9px;background:#fff;color:#374151;font:inherit;font-size:12px;font-weight:600;line-height:1;cursor:pointer;flex:none;text-decoration:none;white-space:nowrap}
.cloak-btn:hover{background:#f3f4f6}
.cloak-btn:disabled{opacity:.45;cursor:default}
.cloak-go{background:#111827;border-color:#111827;color:#fff}
.cloak-form{display:flex;align-items:center;gap:4px;flex:1 1 230px;min-width:0}
.cloak-input{flex:1;min-width:0;min-height:30px;padding:0 9px;border:1px solid #e5e7eb;border-radius:9px;font:inherit;font-size:12.5px;color:#111827;outline:0;background:#fff}
.cloak-input:focus{border-color:#fb923c;box-shadow:0 0 0 3px rgba(251,146,60,.18)}
.cloak-notice{margin:0;padding:5px 10px;background:#fffbeb;border-bottom:1px solid #fde68a;color:#92400e;font-size:11px;line-height:1.45}
.cloak-main{position:relative;flex:1;min-height:0;display:flex}
.cloak-frame{flex:1;width:100%;height:100%;border:0;display:block;background:#fff}
.cloak-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:22px 18px;text-align:center;background:#fff;overflow-y:auto}
.cloak-empty[hidden],.cloak-frame[hidden]{display:none}
.cloak-empty h1{font-size:22px;letter-spacing:-.03em;margin:0}
.cloak-empty p{margin:0;font-size:13px;line-height:1.55;color:#6b7280;max-width:480px}
.cloak-empty .small{font-size:11.5px;color:#9ca3af}
.cloak-steps{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:5px;text-align:left;max-width:520px;width:100%;font-size:12px;line-height:1.5;color:#6b7280}
.cloak-steps li{display:flex;gap:7px;align-items:flex-start}
.cloak-steps strong{color:#111827}
.cloak-steps .num{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:6px;background:#f3f4f6;color:#374151;font-size:10px;font-weight:700;flex:none;margin-top:1px}
.cloak-mark{width:44px;height:44px;border-radius:13px;background:linear-gradient(135deg,#fb923c,#ea580c);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:20px}
.cloak-inline{color:#ea580c;font-weight:600;text-decoration:none}
.cloak-inline:hover{text-decoration:underline}
@media (max-width:640px){.cloak-form{order:-1;flex:1 1 100%}.cloak-lbl{display:none}.cloak-btn{padding:0 8px}.cloak-notice{font-size:10.5px}.cloak-empty h1{font-size:20px}}`;
  const script = `(function(){
"use strict";
var KEY="portal.cloak.v1",SESSION="portal.session.v2";
var frame=document.getElementById("cloakFrame"),empty=document.getElementById("cloakEmpty"),input=document.getElementById("cloakInput"),form=document.getElementById("cloakForm"),back=document.getElementById("cloakBack"),forward=document.getElementById("cloakForward"),reloadBtn=document.getElementById("cloakReload"),original=document.getElementById("cloakOriginal");
var emptyTextEl=document.getElementById("cloakEmptyText");
var defaultText=emptyTextEl?emptyTextEl.textContent:"";
var state={stack:[],index:-1,pt:"",ptAt:0,se:""};
var errorText="",retryFor="";
function isHttp(u){var s=String(u||"").toLowerCase();return s.indexOf("http://")===0||s.indexOf("https://")===0;}
try{
  var saved=JSON.parse(localStorage.getItem(KEY)||"null");
  if(saved&&Array.isArray(saved.stack)){
    state.stack=saved.stack.filter(function(u){return typeof u==="string"&&isHttp(u);}).slice(-40);
    state.index=Math.min(state.stack.length-1,Math.max(-1,Number(saved.index)));
    state.pt=typeof saved.pt==="string"?saved.pt:"";
    state.ptAt=Number(saved.ptAt)||0;
    state.se=typeof saved.se==="string"?saved.se:"";
  }
}catch(e){}
try{
  var qpt=new URLSearchParams(location.search).get("pt");
  if(qpt&&!state.pt){state.pt=String(qpt).slice(0,1024);state.ptAt=Date.now();}
}catch(e){}
try{
  var qse=new URLSearchParams(location.search).get("se");
  if(qse&&/^[a-z0-9_-]+$/.test(qse)){state.se=qse;}
}catch(e){}
var SEARCHES={bing:"https://www.bing.com/search?q=",google:"https://www.google.com/search?q=",duckduckgo:"https://html.duckduckgo.com/html/?q=",startpage:"https://www.startpage.com/sp/search?query=",brave:"https://search.brave.com/search?q=",ecosia:"https://www.ecosia.org/search?q="};
function searchUrl(q){var e=SEARCHES[state.se]?state.se:"bing";return SEARCHES[e]+encodeURIComponent(q);}
function save(){try{localStorage.setItem(KEY,JSON.stringify({stack:state.stack,index:state.index,pt:state.pt,ptAt:state.ptAt,se:state.se}));}catch(e){}}
function current(){return state.index>=0&&state.index<state.stack.length?state.stack[state.index]:"";}
function normalize(raw){
  var text=String(raw||"").trim();
  if(!text)return "";
  if(isHttp(text))return text;
  var scheme=text.match(/^([a-z][a-z0-9+.-]*):/i);
  if(scheme){
    var s=scheme[1].toLowerCase();
    if(s==="file"||s==="data"||s==="ftp"||s==="javascript"||s==="about"||s==="view-source"||s==="blob"||s==="mailto"||s==="tel")return text;
  }
  if(text.charAt(0)==="[")return "https://"+text;
  if(text.indexOf(" ")<0&&text.indexOf(":")>=0&&/^[0-9a-f:]+$/i.test(text))return "https://["+text+"]";
  if(text.indexOf(" ")<0&&/^[a-z0-9-]+(\\.[a-z0-9-]+)+(:[0-9]+)?(\\/[^\\s]*)?$/i.test(text))return "https://"+text;
  if(text.indexOf(" ")<0&&/^(localhost|([0-9]{1,3}\\.){3}[0-9]{1,3})(:[0-9]+)?(\\/[^\\s]*)?$/i.test(text))return "https://"+text;
  return searchUrl(text);
}
function proxyUrl(target,nonce){
  return "/api/proxy?url="+encodeURIComponent(target)+"&pt="+encodeURIComponent(state.pt)+"&ua=desktop&cloak=1"+(nonce?"&r="+nonce:"");
}
function updateChrome(){
  var t=current();
  if(document.activeElement!==input)input.value=t;
  if(t){original.hidden=false;original.href="/cloak?pt="+encodeURIComponent(state.pt)+"&se="+encodeURIComponent(state.se||"bing")+"#"+encodeURIComponent(t);}else{original.hidden=true;original.removeAttribute("href");}
  back.disabled=state.index<=0;
  if(forward)forward.disabled=state.index>=state.stack.length-1;
  var showEmpty=!t||Boolean(errorText);
  empty.hidden=!showEmpty;
  frame.hidden=showEmpty;
  if(emptyTextEl)emptyTextEl.textContent=errorText||defaultText;
}
function showError(text){errorText=text||"";updateChrome();}
function load(target,options){
  if(!target)return;
  options=options||{};
  if(options.push!==false&&current()!==target){
    state.stack=state.stack.slice(0,state.index+1);
    state.stack.push(target);
    if(state.stack.length>40)state.stack.shift();
    state.index=state.stack.length-1;
  }
  errorText="";
  try{history.replaceState(null,"","#"+encodeURIComponent(target));}catch(e){}
  save();
  frame.src=proxyUrl(target,options.reload?String(Date.now()):"");
  updateChrome();
}
function getToken(done){
  if(state.pt&&Date.now()-state.ptAt<8*3600*1000){done(true);return;}
  var token="";
  try{token=localStorage.getItem(SESSION)||"";}catch(e){}
  if(!token){done(false);return;}
  fetch("/api/auth/me",{headers:{Authorization:"Bearer "+token}}).then(function(r){return r.json();}).then(function(d){
    if(d&&d.ok&&d.proxyToken){state.pt=d.proxyToken;state.ptAt=Date.now();save();done(true);}else done(false);
  }).catch(function(){done(false);});
}
function openTarget(raw){
  var target=normalize(raw);
  if(!target)return;
  getToken(function(ok){
    if(!ok){showError("Sign in to Nexus in this browser first, then press Reload.");return;}
    load(target);
  });
}
var pending="";
try{
  if(location.hash.length>1){
    var rawHash=location.hash.slice(1);
    try{rawHash=decodeURIComponent(rawHash);}catch(e){}
    if(isHttp(rawHash))pending=rawHash;
  }
}catch(e){}
try{
  if(!pending){
    var queryUrl=new URLSearchParams(location.search).get("url");
    if(queryUrl&&isHttp(queryUrl))pending=queryUrl;
  }
}catch(e){}
form.addEventListener("submit",function(ev){ev.preventDefault();openTarget(input.value);});
back.addEventListener("click",function(){
  if(state.index<=0)return;
  state.index-=1;
  save();
  load(current(),{push:false});
});
if(forward)forward.addEventListener("click",function(){
  if(state.index>=state.stack.length-1)return;
  state.index+=1;
  save();
  load(current(),{push:false});
});
reloadBtn.addEventListener("click",function(){
  var t=current();
  if(!t)return;
  getToken(function(ok){
    if(!ok){showError("Sign in to Nexus in this browser first, then press Reload.");return;}
    load(t,{push:false,reload:true});
  });
});
var leaving="",recoverAt=0;
function recoverCloak(){
  try{
    var now=Date.now();
    if(now-recoverAt<1800)return;
    recoverAt=now;
    var t=leaving||current();
    leaving="";
    if(!t||!isHttp(t))return;
    if(current()!==t){
      state.stack=state.stack.slice(0,state.index+1);
      state.stack.push(t);
      if(state.stack.length>40)state.stack.shift();
      state.index=state.stack.length-1;
    }
    errorText="";
    try{history.replaceState(null,"","#"+encodeURIComponent(t));}catch(e){}
    save();
    frame.src=proxyUrl(t,String(Date.now()));
    updateChrome();
  }catch(e){}
}
window.addEventListener("message",function(ev){
  try{
    if(ev.origin!==location.origin)return;
    var d=ev.data;
    if(!d||typeof d!=="object")return;
    if(d.type==="nexus-cloak-leave"&&typeof d.url==="string"&&isHttp(d.url)){leaving=d.url;return;}
    if(ev.source!==frame.contentWindow)return;
    if(d.type!=="nexus-cloak"||typeof d.url!=="string"||!isHttp(d.url))return;
    var url=d.url;
    if(current()===url){updateChrome();return;}
    var ahead=state.stack.indexOf(url,state.index+1);
    if(ahead>=0){state.index=ahead;}
    else{state.stack=state.stack.slice(0,state.index+1);state.stack.push(url);if(state.stack.length>40)state.stack.shift();state.index=state.stack.length-1;}
    errorText="";
    try{history.replaceState(null,"","#"+encodeURIComponent(url));}catch(e2){}
    save();
    updateChrome();
  }catch(e){}
});
frame.addEventListener("load",function(){
  var doc=null,cross=false;
  try{doc=frame.contentDocument;}catch(e){cross=true;}
  if(cross||!doc){
    setTimeout(function(){var d=null;try{d=frame.contentDocument;}catch(e2){}if(!d)recoverCloak();},140);
    return;
  }
  try{
    var text=doc&&doc.body?String(doc.body.innerText||doc.body.textContent||""):"";
    if(text.indexOf("Proxy session expired")>=0&&retryFor!==current()){
      retryFor=current();
      state.pt="";
      state.ptAt=0;
      save();
      var t=current();
      getToken(function(ok){if(ok&&t)load(t,{push:false,reload:true});});
    }
  }catch(e){}
});
setInterval(function(){try{if(!frame.contentDocument)recoverCloak();}catch(e){recoverCloak();}},900);
function begin(){
  var start=pending||current();
  if(!start){updateChrome();return;}
  getToken(function(ok){
    if(!ok){showError("Sign in to Nexus in this browser first, then press Reload.");return;}
    load(start);
  });
}
begin();
})();`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><title>Internet Cloak — Nexus</title><style>${css}</style></head><body>
<header class="cloak-bar">
  <button type="button" class="cloak-btn" id="cloakBack" aria-label="Back" title="Back" disabled>‹<span class="cloak-lbl"> Back</span></button>
  <button type="button" class="cloak-btn" id="cloakForward" aria-label="Forward" title="Forward" disabled>›<span class="cloak-lbl"> Forward</span></button>
  <button type="button" class="cloak-btn" id="cloakReload" aria-label="Reload" title="Reload">↻<span class="cloak-lbl"> Reload</span></button>
  <form class="cloak-form" id="cloakForm" autocomplete="off">
    <input class="cloak-input" id="cloakInput" type="text" inputmode="url" enterkeyhint="go" spellcheck="false" autocapitalize="off" placeholder="Paste a public web address or search" aria-label="Website address or search">
    <button type="submit" class="cloak-go">Go</button>
  </form>
  <a class="cloak-btn" id="cloakOriginal" target="_blank" rel="noopener noreferrer" hidden>New cloak tab</a>
  <a class="cloak-btn" id="cloakExit" href="/#/home" title="Exit Internet Cloak — back to Nexus">Exit</a>
</header>
<p class="cloak-notice">Public pages only. Do not enter passwords or payment details. This is not a VPN.</p>
<main class="cloak-main">
  <iframe id="cloakFrame" class="cloak-frame" title="Internet Cloak page" referrerpolicy="no-referrer" allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture"></iframe>
  <div class="cloak-empty" id="cloakEmpty">
    <div class="cloak-mark">N</div>
    <h1>Internet Cloak</h1>
    <p id="cloakEmptyText">Open a public web page in this full-window Nexus browser. Links, images, styles, scripts and redirects stay routed through the Nexus proxy.</p>
    <ul class="cloak-steps">
      <li><span class="num">1</span><span><strong>You paste a link.</strong> Type an address above or open one from Nexus.</span></li>
      <li><span class="num">2</span><span><strong>Nexus fetches the page.</strong> The Nexus Worker gets the public page for you.</span></li>
      <li><span class="num">3</span><span><strong>Sites see Nexus instead of you.</strong> The site sees the Worker's connection, not your own address.</span></li>
      <li><span class="num">4</span><span><strong>Links stay inside the cloak.</strong> Links, forms, styles, scripts and images are rewritten to stay in Nexus.</span></li>
    </ul>
    <p class="small">No logins, payments, VPN, or bulk scraping. <a class="cloak-inline" href="/#/trust">How Nexus works</a></p>
  </div>
</main>
<script>${script}</script>
</body></html>`;
}

async function handleProxy(request, env, ctx, url) {
  const pt = url.searchParams.get("pt") || "";
  const proxyAuth = await verifySignedToken(env, pt, "proxy");
  const documentNav = isDocumentRequest(request);
  if (!proxyAuth) {
    if (documentNav) {
      const cont = url.searchParams.get("url") || "";
      const location = `${url.origin}/?proxy_continue=${encodeURIComponent(cont)}`;
      return new Response(null, { status: 302, headers: baseHeaders({ Location: location, "Cache-Control": "no-store" }) });
    }
    return textResponse(proxyMessagePage("Proxy session expired", "Reload Nexus and open the page again.", "401 · proxy token"), 401, "text/html; charset=utf-8");
  }
  const targetCheck = validateProxyTarget(url.searchParams.get("url") || "");
  if (!targetCheck.ok) {
    return textResponse(proxyMessagePage("Cannot open that URL", targetCheck.error, "400 · bad target"), 400, "text/html; charset=utf-8");
  }
  const target = targetCheck.target;
  const method = request.method.toUpperCase();
  if (!["GET", "HEAD", "POST"].includes(method)) {
    return textResponse("Method not allowed", 405, "text/plain; charset=utf-8", { Allow: "GET, HEAD, POST" });
  }

  const targetHost = target.hostname.toLowerCase();
  const uaParam = url.searchParams.get("ua");
  const uaMode = uaParam === "mobile" ? "mobile" : (uaParam === "desktop" ? "desktop" : (targetHost.endsWith("tiktok.com") ? "mobile" : "desktop"));
  const cloak = url.searchParams.get("cloak") === "1";
  const fetchContext = {
    env, request, origin: url.origin, pt, ua: uaMode, cloak,
    targetUrl: target.href, targetOrigin: target.origin
  };

  if (documentNav) {
    const owner = isAdminEmail(env, proxyAuth.sub);
    if (!owner && await isBlacklisted(env, proxyAuth.sub)) {
      return textResponse(proxyMessagePage("Access revoked", "An admin removed this email. Reload Nexus and sign in again.", "403 · blacklisted"), 403, "text/html; charset=utf-8");
    }
    const tier = owner ? "admin" : ((await getTierOverride(env, proxyAuth.sub)) || proxyAuth.tier);
    const limit = tierDefinition(tier).proxyDaily;
    if (limit != null) {
      const used = await getUsage(env, proxyAuth.sub, "proxy");
      if (used >= limit) {
        const label = tierDefinition(tier).label || tier;
        return textResponse(proxyMessagePage("Daily proxy limit reached", `Your ${label} plan includes ${limit} proxied pages per day. B-Tier and Admin browsing are unlimited. The counter resets at 00:00 UTC.`, "429 · daily proxy limit"), 429, "text/html; charset=utf-8");
      }
      await incrementUsage(env, proxyAuth.sub, "proxy");
    }
  }

  // Static asset cache (A3): only for plain GET requests without Range, Authorization, or Cookie.
  let cache = null;
  let cacheKey = "";
  if (proxyRequestCacheable(request)) {
    cache = edgeCache();
    if (cache) {
      cacheKey = proxyCacheKey(url.origin, target.href, uaMode);
      try {
        const hit = await cache.match(new Request(cacheKey, { method: "GET" }));
        if (hit) return proxyCacheHitResponse(hit);
      } catch {}
    }
  }

  let headers = upstreamHeadersFor(request, target, fetchContext);
  const tiktokTarget = isTikTokHost(targetHost);
  if (tiktokTarget) {
    const jar = await getTikTokCookieJar(env);
    const jarHeader = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
    const mergedCookie = mergeCookieHeader(jarHeader, request.headers.get("Cookie"));
    if (mergedCookie) headers.set("Cookie", mergedCookie);
  }

  let body;
  if (method === "POST") {
    const incomingLength = Number(request.headers.get("content-length") || 0);
    if (incomingLength > PROXY_BODY_LIMIT) {
      return textResponse(proxyMessagePage("Request too large", "POST bodies through the proxy are limited to 512 KB.", "413 · body too large"), 413, "text/html; charset=utf-8");
    }
    const limited = await readLimitedBody(request, PROXY_BODY_LIMIT);
    if (!limited.ok) {
      return textResponse(proxyMessagePage("Request too large", "POST bodies through the proxy are limited to 512 KB.", "413 · body too large"), 413, "text/html; charset=utf-8");
    }
    body = limited.body;
    const ct = request.headers.get("Content-Type");
    if (ct) headers.set("Content-Type", ct);
  }

  let result;
  try {
    result = await fetchProxyUpstream(target, method, headers, body, url.origin);
  } catch {
    result = { error: "network", timedOut: false, url: target };
  }

  let usedBackup = false;
  if (result.error) {
    if (result.error === "blocked-redirect") {
      return textResponse(proxyMessagePage("Cannot open that URL", result.message || "That page redirected to an address Nexus cannot open.", "403 · blocked redirect", {
        retryUrl: url.href, originalUrl: target.href, pathLabel: "Path: own proxy"
      }), 403, "text/html; charset=utf-8", { "X-Portal-Cache": "MISS" });
    }
    if (result.error === "redirect-loop" || result.error === "bad-redirect") {
      return textResponse(proxyMessagePage("Redirect loop", result.message || "That page kept redirecting in a loop, so Nexus stopped.", "508 · redirect loop", {
        retryUrl: url.href, originalUrl: target.href, pathLabel: "Path: own proxy"
      }), 508, "text/html; charset=utf-8", { "X-Portal-Cache": "MISS" });
    }
    // Network failure or timeout: retry once through the Backup Relay for GET/HEAD only (A5).
    let backupAttempted = false;
    if (method === "GET" || method === "HEAD") {
      backupAttempted = true;
      try {
        const backup = await fetchBackupRelay(target);
        if (backup && backup.status >= 200 && backup.status < 400) {
          result = { response: backup, finalUrl: target, redirects: 0 };
          usedBackup = true;
        } else {
          try { if (backup && backup.body) await backup.body.cancel(); } catch {}
        }
      } catch {}
    }
    if (result.error) {
      const timedOut = Boolean(result.timedOut);
      const title = timedOut ? "The site took too long" : "The site did not respond";
      const message = backupAttempted
        ? (timedOut ? "The upstream server did not answer within 20 seconds. Nexus also tried the Backup Relay." : "The proxy could not reach that address. Nexus also tried the Backup Relay.")
        : (timedOut ? "The upstream server did not answer within 20 seconds. Try again or use the Backup Relay node." : "The proxy could not reach that address. Check the URL or switch proxy nodes.");
      return textResponse(proxyMessagePage(title, message, timedOut ? "504 · gateway timeout" : "502 · bad gateway", {
        retryUrl: url.href,
        originalUrl: (result.url && result.url.href) || target.href,
        pathLabel: backupAttempted ? "Path: backup relay" : "Path: own proxy"
      }), timedOut ? 504 : 502, "text/html; charset=utf-8", { "X-Portal-Cache": "MISS" });
    }
  }

  const upstream = result.response;
  const finalTarget = (result.finalUrl && /^https?:$/.test(result.finalUrl.protocol)) ? result.finalUrl : target;
  fetchContext.targetUrl = finalTarget.href;
  fetchContext.targetOrigin = finalTarget.origin;

  if (tiktokTarget) {
    try {
      const setCookies = typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : (upstream.headers.get("set-cookie") ? [upstream.headers.get("set-cookie")] : []);
      const fresh = cookiesFromSetCookie(setCookies);
      if (Object.keys(fresh).length) {
        const jar = await getTikTokCookieJar(env);
        const next = { ...jar, ...fresh };
        await saveTikTokCookieJar(env, next);
      }
    } catch {}
  }

  const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
  const contentLength = Number(upstream.headers.get("content-length") || 0);
  const isHtml = contentType.includes("text/html") || contentType.includes("application/xhtml+xml");
  const isCss = contentType.includes("text/css");
  const canRewriteHtml = method !== "HEAD" && upstream.status === 200 && isHtml && (!contentLength || contentLength <= MAX_REWRITE_BYTES * 2);
  const canRewriteCss = method !== "HEAD" && upstream.status === 200 && isCss && (!contentLength || contentLength <= MAX_CSS_BYTES * 2);
  const markMiss = (outHeaders) => {
    outHeaders.set("X-Portal-Cache", "MISS");
    if (usedBackup) outHeaders.set("X-Portal-Backup", "1");
    return outHeaders;
  };

  if (canRewriteHtml) {
    try {
      const html = await upstream.text();
      const next = html.length <= MAX_REWRITE_BYTES ? rewriteHtmlDocument(html, finalTarget.href, fetchContext) : html;
      const outHeaders = markMiss(proxyPassthroughHeaders(upstream.headers, true));
      outHeaders.set("Content-Type", "text/html; charset=utf-8");
      return new Response(next, {
        status: 200,
        headers: outHeaders
      });
    } catch {
      return textResponse(proxyMessagePage("Could not rewrite the page", "The page loaded but could not be prepared for the portal frame.", "502 · rewrite error", {
        retryUrl: url.href, originalUrl: finalTarget.href, pathLabel: usedBackup ? "Path: backup relay" : "Path: own proxy"
      }), 502, "text/html; charset=utf-8", { "X-Portal-Cache": "MISS" });
    }
  }

  if (canRewriteCss) {
    try {
      const css = await upstream.text();
      const next = css.length <= MAX_CSS_BYTES ? rewriteCssUrls(css, finalTarget.href, fetchContext) : css;
      const outHeaders = markMiss(proxyPassthroughHeaders(upstream.headers, true));
      outHeaders.set("Content-Type", "text/css; charset=utf-8");
      const response = new Response(next, { status: 200, headers: outHeaders });
      if (cache && cacheKey) await storeProxyCache(cache, cacheKey, response, target.href);
      return response;
    } catch {
      // Fall through to the passthrough below for uncommon CSS responses.
    }
  }

  const noBody = method === "HEAD" || upstream.status === 204 || upstream.status === 304 || (upstream.status >= 300 && upstream.status < 400);
  const outHeaders = markMiss(proxyPassthroughHeaders(upstream.headers, false));
  const response = new Response(noBody ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders
  });
  if (cache && cacheKey && !noBody) {
    try { await storeProxyCache(cache, cacheKey, response, target.href); } catch {}
  }
  return response;
}


/* ---------- Built-in web search (Bing -> DuckDuckGo -> Wikipedia) ---------- */

function decodeHtmlEntities(value) {
  return String(value || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, code) => {
    const lower = code.toLowerCase();
    if (lower === "amp") return "&";
    if (lower === "lt") return "<";
    if (lower === "gt") return ">";
    if (lower === "quot") return '"';
    if (lower === "apos" || lower === "39") return "'";
    if (lower === "nbsp") return " ";
    if (lower === "hellip") return "…";
    if (lower === "mdash") return "—";
    if (lower === "ndash") return "–";
    if (lower === "rsquo") return "’";
    if (lower === "lsquo") return "‘";
    if (lower === "rdquo") return "”";
    if (lower === "ldquo") return "“";
    if (lower.startsWith("#x")) { try { return String.fromCodePoint(parseInt(lower.slice(2), 16)); } catch { return match; } }
    if (lower.startsWith("#")) { try { return String.fromCodePoint(parseInt(lower.slice(1), 10)); } catch { return match; } }
    return match;
  });
}

function stripHtmlText(value) {
  return decodeHtmlEntities(String(value || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function stripTrackingParams(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const kept = [];
    for (const [key, value] of u.searchParams.entries()) {
      const lower = key.toLowerCase();
      if (lower.startsWith("utm_") || SEARCH_TRACKING_PARAMS.has(lower)) continue;
      if (lower === "ref" && !/^https?:\/\//i.test(value) && !value.includes("/")) continue;
      kept.push([key, value]);
    }
    const out = new URL(u.origin + u.pathname + u.hash);
    for (const [key, value] of kept) out.searchParams.append(key, value);
    return out.href;
  } catch { return rawUrl; }
}

function bingResultUrl(rawHref, base) {
  const raw = decodeHtmlEntities(rawHref);
  try {
    const u = new URL(raw, base || "https://www.bing.com/");
    if (/(^|\.)bing\.com$/i.test(u.hostname) && /^\/ck\/a/i.test(u.pathname)) {
      const encoded = u.searchParams.get("u") || "";
      if (/^a1/i.test(encoded)) {
        const body = encoded.slice(2).replace(/-/g, "+").replace(/_/g, "/");
        const padded = body + "===".slice((body.length + 3) % 4);
        try {
          const decoded = atob(padded);
          if (/^https?:\/\//i.test(decoded)) return decoded;
        } catch {}
      }
    }
    return u.href;
  } catch { return raw; }
}

function parseBingResults(html) {
  const results = [];
  const blocks = String(html || "").split(/<li\b[^>]*class\s*=\s*["'][^"']*\bb_algo\b[^"']*["'][^>]*>/i).slice(1);
  for (const block of blocks) {
    if (results.length >= 10) break;
    const linkMatch = block.match(/<h2\b[^>]*>[\s\S]*?<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const url = bingResultUrl(linkMatch[1], "https://www.bing.com/");
    if (!/^https?:\/\//i.test(url)) continue;
    let host = "";
    try { host = new URL(url).hostname.toLowerCase(); } catch { continue; }
    if (/(^|\.)(bing\.com|microsoft\.com|microsofttranslator\.com|live\.com)$/.test(host)) continue;
    const title = stripHtmlText(linkMatch[2]);
    if (!title) continue;
    let snippet = "";
    const capMatch = block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i) || block.match(/class\s*=\s*["'][^"']*b_caption[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (capMatch) snippet = stripHtmlText(capMatch[1]);
    results.push({ title, url: stripTrackingParams(url), snippet, host });
  }
  return results;
}

function duckDuckGoResultUrl(rawHref) {
  const raw = decodeHtmlEntities(rawHref);
  try {
    const u = new URL(raw, "https://duckduckgo.com/");
    const wrapped = u.searchParams.get("uddg");
    if (wrapped) {
      try { return decodeURIComponent(wrapped); } catch { return wrapped; }
    }
    return u.href;
  } catch { return raw; }
}

function parseDuckDuckGoResults(html) {
  const text = String(html || "");
  const results = [];
  const re = /<a\b([^>]*class\s*=\s*["'][^"']*\bresult__a\b[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = re.exec(text)) && results.length < 10) {
    const hrefAttr = match[1].match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefAttr) continue;
    const url = duckDuckGoResultUrl(hrefAttr[1]);
    if (!/^https?:\/\//i.test(url)) continue;
    let host = "";
    try { host = new URL(url).hostname.toLowerCase(); } catch { continue; }
    if (/(^|\.)duckduckgo\.com$/i.test(host)) continue;
    const title = stripHtmlText(match[2]);
    if (!title) continue;
    const tail = text.slice(re.lastIndex, re.lastIndex + 3000);
    const snipMatch = tail.match(/class\s*=\s*["'][^"']*\bresult__snippet\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div)>/i);
    const snippet = snipMatch ? stripHtmlText(snipMatch[1]) : "";
    results.push({ title, url: stripTrackingParams(url), snippet, host });
  }
  return results;
}

async function searchBingHtml(query) {
  const res = await fetchWithTimeout(`https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en&count=10`, {
    method: "GET",
    redirect: "follow",
    headers: {
      "User-Agent": DESKTOP_UA,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    }
  }, 9000);
  if (!res.ok) throw new Error(`Bing HTTP ${res.status}`);
  return parseBingResults(await res.text());
}

async function searchDuckDuckGoHtml(query) {
  const res = await fetchWithTimeout(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    method: "GET",
    redirect: "follow",
    headers: {
      "User-Agent": DESKTOP_UA,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    }
  }, 9000);
  if (!res.ok) throw new Error(`DuckDuckGo HTTP ${res.status}`);
  return parseDuckDuckGoResults(await res.text());
}

async function searchWikipedia(query) {
  const res = await fetchWithTimeout(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=5`, {
    method: "GET",
    redirect: "follow",
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, 9000);
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
  const data = await res.json();
  const list = data && data.query && Array.isArray(data.query.search) ? data.query.search : [];
  return list.slice(0, 5).map(item => {
    const title = String(item.title || "");
    return {
      title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      snippet: stripHtmlText(item.snippet || ""),
      host: "en.wikipedia.org"
    };
  }).filter(item => item.title);
}

async function handleSearch(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const query = clampString(url.searchParams.get("q") || "", 200).trim();
  if (!query) return errorJson("Enter a search term.", 400, "QUERY_REQUIRED");
  const luckyParam = url.searchParams.get("lucky");
  const lucky = luckyParam === "1" || luckyParam === "true";

  let cache = null;
  let cacheKey = "";
  if (edgeCache()) {
    cache = edgeCache();
    try {
      const digest = await crypto.subtle.digest("SHA-256", encoder.encode(query.toLowerCase()));
      cacheKey = `${url.origin}${SEARCH_CACHE_PREFIX}${b64url(digest)}?lucky=${lucky ? "1" : "0"}`;
      const hit = await cache.match(new Request(cacheKey, { method: "GET" }));
      if (hit) {
        return new Response(hit.body, {
          status: 200,
          headers: baseHeaders({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Portal-Cache": "HIT" })
        });
      }
    } catch {}
  }

  let bingResults = [];
  let bingOk = false;
  try { bingResults = await searchBingHtml(query); bingOk = true; } catch {}
  let results = bingResults;
  let source = bingResults.length ? "Bing" : "";
  let anyOk = bingOk;

  if (results.length < 3) {
    let ddgResults = [];
    let ddgOk = false;
    try { ddgResults = await searchDuckDuckGoHtml(query); ddgOk = true; anyOk = true; } catch {}
    if (ddgOk && ddgResults.length > results.length) { results = ddgResults; source = "DuckDuckGo"; }
    if (!results.length) {
      try {
        const wikiResults = await searchWikipedia(query);
        anyOk = true;
        if (wikiResults.length) { results = wikiResults; source = "Wikipedia"; }
      } catch {}
    }
  }

  if (!results.length && !anyOk) {
    return errorJson("Search sources are unavailable right now. Try again in a moment.", 502, "SEARCH_UNAVAILABLE");
  }

  const trimmed = results.slice(0, 10);
  const payload = {
    ok: true,
    query,
    source: source || "Bing",
    results: trimmed,
    instant: trimmed[0] || null
  };
  if (lucky) payload.redirect = trimmed[0] ? trimmed[0].url : null;

  if (cache && cacheKey) {
    try {
      const headers = baseHeaders({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=600" });
      await cache.put(new Request(cacheKey), new Response(JSON.stringify(payload), { status: 200, headers }));
    } catch {}
  }
  return json(payload);
}


/* ---------- Roblox games (free public Roblox APIs) ---------- */

const ROBLOX_SORTS = {
  "top-trending": "top-trending",
  "top-playing-now": "top-playing-now",
  "up-and-coming": "up-and-coming",
  "fun-with-friends": "fun-with-friends",
  "top-revisited": "top-revisited"
};
const ROBLOX_FALLBACK_WORDS = {
  "top-trending": "trending",
  "top-playing-now": "playing now",
  "up-and-coming": "up and coming",
  "fun-with-friends": "fun with friends",
  "top-revisited": "revisited"
};
const ROBLOX_CACHE_MS = 60 * 1000;

async function robloxJson(url) {
  const res = await fetchWithTimeout(url, {
    method: "GET",
    redirect: "follow",
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA, "Referer": "https://www.roblox.com/" }
  }, 7000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function robloxTokenDecode(token) {
  const raw = String(token || "").trim();
  if (!raw.startsWith("v1.")) return { sessionId: "", pageToken: raw.slice(0, 600) };
  try {
    const data = safeJsonParse(decoder.decode(b64urlDecode(raw.slice(3))), null);
    if (!data || typeof data !== "object") return { sessionId: "", pageToken: "" };
    return {
      sessionId: clampString(data.s || "", 64),
      pageToken: clampString(data.t || "", 400)
    };
  } catch { return { sessionId: "", pageToken: "" }; }
}

function robloxTokenEncode(sessionId, pageToken) {
  if (!pageToken) return "";
  const body = b64url(encoder.encode(JSON.stringify({ s: sessionId, t: pageToken })));
  return `v1.${body}`.slice(0, 600);
}

async function fetchRobloxIcons(placeIds) {
  const ids = [...new Set(placeIds.map(id => String(id || "")).filter(id => /^\d{1,25}$/.test(id)))].slice(0, 60);
  if (!ids.length) return {};
  const cache = mem.robloxIcons || (mem.robloxIcons = new Map());
  const key = ids.join(",");
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < ROBLOX_CACHE_MS) return cached.value;
  const url = `https://thumbnails.roblox.com/v1/places/gameicons?placeIds=${ids.join(",")}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`;
  const load = async () => {
    const data = await robloxJson(url);
    const map = {};
    for (const item of Array.isArray(data?.data) ? data.data : []) {
      const image = String(item && item.imageUrl || "");
      if (/^https:\/\//i.test(image)) map[String(item.targetId)] = image;
    }
    return map;
  };
  try {
    let map;
    try { map = await load(); }
    catch (err) {
      if (!/429/.test(String(err && err.message || ""))) throw err;
      await new Promise(resolve => setTimeout(resolve, 400));
      map = await load();
    }
    cache.set(key, { at: Date.now(), value: map });
    if (cache.size > 100) cache.delete(cache.keys().next().value);
    return map;
  } catch { return {}; }
}

function robloxItemFromContent(item, icons) {
  if (!item || typeof item !== "object") return null;
  const id = String(item.rootPlaceId || "").trim();
  if (!/^\d{1,25}$/.test(id)) return null;
  const up = Math.max(0, Number(item.totalUpVotes) || 0);
  const down = Math.max(0, Number(item.totalDownVotes) || 0);
  return {
    id,
    universeId: item.universeId != null ? item.universeId : null,
    name: clampString(item.name || "Roblox game", 140),
    creator: clampString(item.creatorName || "", 80),
    players: Math.max(0, Number(item.playerCount) || 0),
    rating: up + down > 0 ? Math.round((up / (up + down)) * 100) : null,
    icon: icons[id] || "",
    url: `https://www.roblox.com/games/${id}`
  };
}

async function handleRobloxGames(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  let q = String(url.searchParams.get("q") || "").trim().slice(0, 80);
  const sortRaw = String(url.searchParams.get("sort") || "top-trending").trim();
  const sort = ROBLOX_SORTS[sortRaw] ? sortRaw : "top-trending";
  const tokenRaw = clampString(url.searchParams.get("token") || "", 600).trim();
  const decodedToken = robloxTokenDecode(tokenRaw);
  const sessionId = decodedToken.sessionId || (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : randomBase62(36));
  const pageToken = decodedToken.pageToken || "";
  const cacheKey = JSON.stringify([q.toLowerCase(), sort, pageToken]);
  const cache = mem.robloxGames || (mem.robloxGames = new Map());
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < ROBLOX_CACHE_MS) return json({ ...cached.value, cached: true });

  let items = [];
  let nextToken = "";
  let source = "Roblox Explore";
  const collect = (list, max) => {
    const out = [];
    const seen = new Set();
    for (const raw of Array.isArray(list) ? list : []) {
      const item = raw && (raw.contentType ? raw : { contentType: "Game", ...raw });
      if (!item) continue;
      if (item.contentType && item.contentType !== "Game") continue;
      const id = String(item.rootPlaceId || (item.contents && item.contents[0] && item.contents[0].rootPlaceId) || "").trim();
      if (!/^\d{1,25}$/.test(id) || seen.has(id)) continue;
      seen.add(id);
      out.push(item);
      if (out.length >= max) break;
    }
    return out;
  };

  if (q) {
    try {
      const data = await robloxJson(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(q)}&pageToken=${encodeURIComponent(pageToken)}&sessionId=${encodeURIComponent(sessionId)}`);
      const groups = Array.isArray(data?.searchResults) ? data.searchResults : [];
      const contents = [];
      for (const group of groups) {
        if (group && Array.isArray(group.contents)) contents.push(...group.contents);
      }
      items = collect(contents, 40);
      nextToken = robloxTokenEncode(sessionId, clampString(data?.nextPageToken || "", 400));
      source = "Roblox Search";
    } catch (err) {
      const reason = err && err.message ? err.message : "network";
      return errorJson(`Roblox did not answer (${reason}). Try again in a moment.`, 502, "ROBLOX_UNAVAILABLE");
    }
  } else {
    try {
      const data = await robloxJson(`https://apis.roblox.com/explore-api/v1/get-sort-content?sessionId=${encodeURIComponent(sessionId)}&sortId=${encodeURIComponent(sort)}`);
      items = collect(data?.games, 60);
      source = "Roblox Explore";
    } catch {
      try {
        const fallbackQuery = ROBLOX_FALLBACK_WORDS[sort] || "trending";
        const data = await robloxJson(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(fallbackQuery)}&pageToken=&sessionId=${encodeURIComponent(sessionId)}`);
        const groups = Array.isArray(data?.searchResults) ? data.searchResults : [];
        const contents = [];
        for (const group of groups) {
          if (group && Array.isArray(group.contents)) contents.push(...group.contents);
        }
        items = collect(contents, 60);
        nextToken = robloxTokenEncode(sessionId, clampString(data?.nextPageToken || "", 400));
        source = `Roblox Search (${fallbackQuery})`;
      } catch (err) {
        const reason = err && err.message ? err.message : "network";
        return errorJson(`Roblox did not answer (${reason}). Try again in a moment.`, 502, "ROBLOX_UNAVAILABLE");
      }
    }
  }

  const icons = await fetchRobloxIcons(items.map(item => String(item.rootPlaceId || "")));
  const shaped = items.map(item => robloxItemFromContent(item, icons)).filter(Boolean);
  const payload = {
    ok: true,
    query: q,
    source,
    sort,
    items: shaped,
    nextToken,
    sessionId
  };
  cache.set(cacheKey, { at: Date.now(), value: payload });
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  return json(payload);
}

/* ---------- Movies (the Internet Archive film collections Xies Movies uses) ---------- */

const MOVIE_PAGE_SIZE = 24;
const MOVIE_PUBLIC_DOMAIN_MARK = "https://creativecommons.org/publicdomain/mark/1.0/";

// The same film collections and safety filter the Xies Movies hub uses on the Internet Archive.
const MOVIE_COLLECTION_QUERY = "(collection:feature_films OR collection:classic_films OR collection:SciFi_Horror OR collection:film_noir OR collection:comedy_films OR collection:animationandcartoons OR collection:silent_films OR collection:western_films OR collection:documentary_films)";
const MOVIE_SAFE_FILTER = " AND -title:(sex OR erotic OR nude OR xxx OR porn OR publicvideos OR batch OR \"stock footage\" OR \"stock clips\" OR trailer OR teaser) AND -subject:(sex OR erotic OR nude OR xxx OR porn OR \"stock footage\" OR \"stock clips\")";
const MOVIE_TITLE_SKIP = /trailer|teaser|clip|interview|scene|review|behind the scenes|soundtrack|featurette/i;

// Rights rule: a full film plays only with a public-domain, CC0, CC-BY or CC-BY-SA license on the Archive,
// or when the id is one of the catalog.json movies.featured films.
const MOVIE_LICENSE_RULES = [
  /publicdomain/i,
  /creativecommons\.org\/licenses\/by\//i,
  /creativecommons\.org\/licenses\/by-sa\//i,
  /creativecommons\.org\/licenses\/by-nd\//i
];
function movieLicenseOk(licenseRaw) {
  const license = String(licenseRaw || "").trim();
  if (!license) return false;
  return MOVIE_LICENSE_RULES.some(rule => rule.test(license));
}

// iTunes Store movie genres (same ids the Xies Movies hub uses for its chips and rows).
const MOVIE_GENRES = [
  { id: "4401", name: "Action & Adventure" },
  { id: "4402", name: "Animation" },
  { id: "4403", name: "Classic" },
  { id: "4404", name: "Comedy" },
  { id: "4405", name: "Documentary" },
  { id: "4406", name: "Drama" },
  { id: "4407", name: "Kids & Family" },
  { id: "4408", name: "Musical" },
  { id: "4409", name: "Mystery" },
  { id: "4410", name: "Romance" },
  { id: "4411", name: "Sci-Fi & Fantasy" },
  { id: "4412", name: "Horror" }
];
const MOVIE_HOME_ROW_GENRES = ["4401", "4404", "4407", "4411"];
const MOVIE_HOME_CACHE_MS = 30 * 60 * 1000;
const MOVIE_HOME_KV_TTL_SECONDS = 30 * 60;
const MOVIE_FEED_TIMEOUT_MS = 8000;
const MOVIE_META_CACHE_MS = 5 * 60 * 1000;
const movieHomeCache = new Map();
const movieArchiveCache = new Map();

function movieCuratedList() {
  const list = catalog && catalog.movies && Array.isArray(catalog.movies.curated) ? catalog.movies.curated : [];
  return list.filter(item => item && typeof item.archiveId === "string" && item.archiveId && Number(item.year || 0) >= 2000);
}

/* ---------- Real meme sounds (MyInstants search) ---------- */
async function handleSoundSearch(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const q = clampString(url.searchParams.get("q") || "", 60).replace(/[<>"]/g, " ").trim();
  if (!q) return json({ ok: true, query: "", items: [] });
  let res;
  try {
    res = await fetchWithTimeout(`https://www.myinstants.com/en/search/?name=${encodeURIComponent(q)}`, {
      method: "GET", redirect: "follow",
      headers: { "Accept": "text/html", "User-Agent": DESKTOP_UA }
    }, 10000);
  } catch { return json({ ok: true, query: q, source: "MyInstants", items: [] }); }
  if (!res.ok) return json({ ok: true, query: q, source: "MyInstants", items: [] });
  const html = await res.text();
  const items = [];
  const seen = new Set();
  const re = /onclick="play\('(\/media\/sounds\/[^']+)',\s*'[^']*',\s*'([^']*)'\)"[^>]*title="([^"]*)"/g;
  let m;
  while ((m = re.exec(html)) && items.length < 48) {
    const path = m[1], slug = m[2], titleRaw = m[3];
    const id = String(slug || path);
    if (seen.has(id)) continue;
    seen.add(id);
    const title = clampString(stripHtmlText(titleRaw).replace(/^Play\s+/i, "").trim() || slug, 80);
    items.push({ id, title, url: "https://www.myinstants.com" + path });
  }
  return json({ ok: true, query: q, source: "MyInstants", total: items.length, items });
}

function movieFeaturedList() {
  const curated = movieCuratedList();
  if (curated.length) {
    return curated.map(item => ({
      id: item.archiveId,
      title: item.title || item.archiveId,
      year: item.year || "",
      description: item.blurb || "",
      poster: item.poster || `https://archive.org/services/img/${encodeURIComponent(item.archiveId)}`,
      genre: item.genre || "",
      license: item.license || "",
      trailerUrl: item.trailerUrl || "",
      appleUrl: item.appleUrl || ""
    }));
  }
  const list = catalog && catalog.movies && Array.isArray(catalog.movies.featured) ? catalog.movies.featured : [];
  return list.filter(item => item && typeof item.id === "string");
}

function handleMovieFeatured(request, env) {
  return requireUser(request, env).then(auth => {
    if (!auth.ok) return auth.response;
    const items = movieCuratedList().map(item => ({
      id: item.archiveId,
      archiveId: item.archiveId,
      title: item.title || item.archiveId,
      year: item.year || "",
      genre: item.genre || "",
      blurb: item.blurb || "",
      description: item.blurb || "",
      license: item.license || "",
      poster: item.poster || moviePosterFor(item.archiveId),
      trailerUrl: item.trailerUrl || "",
      trailer: item.trailerUrl || "",
      appleUrl: item.appleUrl || "",
      watchUrl: item.appleUrl || "",
      justWatchUrl: movieJustWatchUrl(item.title || "", item.year || ""),
      freeFull: true
    }));
    return json({ ok: true, source: "Internet Archive • curated", total: items.length, items });
  });
}

function movieFeaturedHas(id) {
  return movieFeaturedList().some(item => item.id === id);
}

function movieGenreName(id) {
  for (const genre of MOVIE_GENRES) if (genre.id === id) return genre.name;
  return "";
}

// The popular movie rows only show films from the current year (2026 today).
function movieThisYear() { return String(new Date().getUTCFullYear()); }
const MOVIE_ONLY_THIS_YEAR = true;

function cleanMovieTitle(raw, fallbackId) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  let title = stripHtmlText(value || "").replace(/\s+/g, " ").trim();
  title = title.replace(/\s*\(\d{4}\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!title) title = String(fallbackId || "").trim();
  return title.slice(0, 90);
}

function cleanMovieYear(raw) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return String(value == null ? "" : value).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 10);
}

function cleanMovieDescription(raw, max = 160) {
  const value = Array.isArray(raw) ? raw.join(" ") : raw;
  return stripHtmlText(value || "").slice(0, max);
}

function moviePosterFor(id) {
  return `https://archive.org/services/img/${encodeURIComponent(id)}`;
}

async function handleMovieSearch(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  let q = String(url.searchParams.get("q") || "").trim().slice(0, 80);
  q = q.replace(/[^A-Za-z0-9\s'-]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  const scopeAll = String(url.searchParams.get("collection") || "").trim().toLowerCase() === "all";
  const pageRaw = Number.parseInt(url.searchParams.get("page") || "1", 10);
  const page = Math.min(20, Math.max(1, Number.isFinite(pageRaw) ? pageRaw : 1));
  let searchQuery;
  if (scopeAll) {
    searchQuery = `mediatype:movies AND ${MOVIE_COLLECTION_QUERY}${MOVIE_SAFE_FILTER}`;
  } else {
    searchQuery = "collection:feature_films AND mediatype:movies AND licenseurl:*publicdomain*";
  }
  if (q) searchQuery += ` AND (title:(${q}) OR description:(${q}))`;
  const endpoint = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(searchQuery)}&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=year&fl%5B%5D=description&fl%5B%5D=downloads&sort%5B%5D=downloads+desc&rows=${MOVIE_PAGE_SIZE}&page=${page}&output=json`;
  let res;
  try {
    res = await fetchWithTimeout(endpoint, {
      method: "GET",
      redirect: "follow",
      headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
    }, 12000);
  } catch (err) {
    const timedOut = Boolean(err && (err.name === "AbortError" || /abort|timeout/i.test(String(err.message || ""))));
    return errorJson(`Movies did not load (${timedOut ? "timeout" : "network"}). Try again in a moment.`, 502, "MOVIES_UNAVAILABLE");
  }
  if (!res.ok) return errorJson(`Movies did not load (Archive HTTP ${res.status}). Try again in a moment.`, 502, "MOVIES_UNAVAILABLE");
  let data;
  try { data = await res.json(); } catch {
    return errorJson("Movies did not load (bad Archive reply). Try again in a moment.", 502, "MOVIES_UNAVAILABLE");
  }
  const response = data && data.response ? data.response : {};
  const docs = Array.isArray(response.docs) ? response.docs : [];
  const total = Math.max(0, Number(response.numFound) || 0);
  const items = [];
  for (const doc of docs) {
    if (!doc) continue;
    const id = String(doc.identifier || "").trim();
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(id)) continue;
    items.push({
      id,
      title: cleanMovieTitle(doc.title, id),
      year: cleanMovieYear(doc.year),
      description: cleanMovieDescription(doc.description, 160),
      downloads: Math.max(0, Number(doc.downloads) || 0),
      poster: moviePosterFor(id),
      justWatchUrl: movieJustWatchUrl(cleanMovieTitle(doc.title, id), cleanMovieYear(doc.year)),
      freeFull: !scopeAll
    });
  }
  return json({
    ok: true,
    query: q,
    collection: scopeAll ? "all" : "feature_films",
    source: scopeAll ? "Internet Archive • film collections" : "Internet Archive • public domain",
    page,
    total,
    hasMore: page * MOVIE_PAGE_SIZE < total,
    items
  });
}

function movieFirstMp4(files) {
  let mp4 = (Array.isArray(files) ? files : []).filter(file => file && typeof file.name === "string" && /\.mp4$/i.test(file.name) && Number(file.size) > 1000000);
  const clean = mp4.filter(file => !/\.ia\.mp4$/i.test(file.name) && !/_512kb\.mp4$/i.test(file.name));
  if (clean.length) mp4 = clean;
  else {
    const nonIa = mp4.filter(file => !/\.ia\.mp4$/i.test(file.name));
    if (nonIa.length) mp4 = nonIa;
  }
  if (!mp4.length) return null;
  mp4.sort((a, b) => Number(b.size) - Number(a.size));
  return mp4[0];
}

async function movieArchiveMeta(id) {
  const cached = movieArchiveCache.get(id);
  if (cached && Date.now() - cached.at < MOVIE_META_CACHE_MS) return cached.data;
  let res;
  try {
    res = await fetchWithTimeout(`https://archive.org/metadata/${encodeURIComponent(id)}`, {
      method: "GET",
      redirect: "follow",
      headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
    }, 10000);
  } catch {
    const error = new Error("metadata timeout");
    error.code = "TIMEOUT";
    throw error;
  }
  if (res.status === 404) { const error = new Error("metadata not found"); error.code = "NOT_FOUND"; throw error; }
  if (!res.ok) { const error = new Error("metadata error"); error.code = "ERROR"; throw error; }
  let data;
  try { data = await res.json(); } catch {
    const error = new Error("metadata json");
    error.code = "ERROR";
    throw error;
  }
  movieArchiveCache.set(id, { at: Date.now(), data });
  if (movieArchiveCache.size > 40) movieArchiveCache.delete(movieArchiveCache.keys().next().value);
  return data;
}

// Builds the play reply for one Archive item. The rights rule lives here:
// public domain, CC0, CC-BY, CC-BY-SA, or one of the catalog.json movies.featured films.
function moviePlayableFor(id, data) {
  const md = data && data.metadata && typeof data.metadata === "object" ? data.metadata : {};
  const licenseRaw = md.licenseurl == null ? "" : String(md.licenseurl).trim();
  if (!movieLicenseOk(licenseRaw) && !movieFeaturedHas(id)) {
    return { ok: false, status: 403, code: "MOVIE_NOT_PUBLIC_DOMAIN", error: "That film is not marked public domain or Creative Commons on the Archive, so Nexus does not play the full film." };
  }
  const file = movieFirstMp4(data.files);
  if (!file) return { ok: false, status: 404, code: "MOVIE_NO_FILE", error: "That movie has no MP4 file to play." };
  return {
    ok: true,
    movie: {
      id,
      title: cleanMovieTitle(md.title, id),
      year: cleanMovieYear(md.year || (md.date ? String(md.date).slice(0, 4) : "")),
      description: cleanMovieDescription(md.description, 400),
      file: file.name,
      duration: Math.round(Number(file.length) || 0),
      sizeMB: Math.round(Number(file.size) / 1048576),
      licenseurl: licenseRaw || MOVIE_PUBLIC_DOMAIN_MARK,
      poster: moviePosterFor(id)
    }
  };
}

async function handleMoviePlay(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  let id = clampString(url.searchParams.get("id") || url.searchParams.get("archiveId") || "", 120).trim();
  if (id === "bad") id = "";
  const titleParam = clampString(url.searchParams.get("title") || "", 90).trim();
  const yearParam = clampString(url.searchParams.get("year") || "", 4).trim();
  if (id) {
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(id)) return errorJson("Choose a movie first.", 400, "BAD_ID");
    let data;
    try { data = await movieArchiveMeta(id); }
    catch (err) {
      if (err && (err.code === "TIMEOUT" || err.code === "NOT_FOUND")) return errorJson("That movie could not be loaded.", 404, "MOVIE_NOT_FOUND");
      return errorJson("That movie could not be loaded. Try again in a moment.", 502, "MOVIE_ERROR");
    }
    const built = moviePlayableFor(id, data);
    if (!built.ok) return errorJson(built.error, built.status, built.code);
    return json({ ok: true, movie: built.movie, matches: 1 });
  }
  const cleanTitle = titleParam.replace(/["()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!cleanTitle) return errorJson("Choose a movie first.", 400, "BAD_ID");
  let findQuery = `mediatype:movies AND title:("${cleanTitle}")`;
  if (/^\d{4}$/.test(yearParam)) findQuery += ` AND year:${yearParam}`;
  findQuery += MOVIE_SAFE_FILTER;
  const findUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(findQuery)}&fl%5B%5D=identifier&fl%5B%5D=title&sort%5B%5D=downloads+desc&rows=14&page=1&output=json`;
  let found;
  try {
    found = await fetchWithTimeout(findUrl, { method: "GET", redirect: "follow", headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA } }, 10000);
  } catch {
    return errorJson("No free full copy found.", 404, "MOVIE_NO_FREE_COPY");
  }
  if (!found.ok) return errorJson("No free full copy found.", 404, "MOVIE_NO_FREE_COPY");
  let findData = null;
  try { findData = await found.json(); } catch { findData = null; }
  const docs = findData && findData.response && Array.isArray(findData.response.docs) ? findData.response.docs : [];
  const candidates = [];
  for (const doc of docs) {
    if (!doc || !doc.identifier) continue;
    const rawTitle = Array.isArray(doc.title) ? doc.title[0] : doc.title;
    if (MOVIE_TITLE_SKIP.test(String(rawTitle || ""))) continue;
    const candidateId = String(doc.identifier).trim();
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(candidateId) || candidates.includes(candidateId)) continue;
    candidates.push(candidateId);
    if (candidates.length >= 3) break;
  }
  for (const candidateId of candidates) {
    let data;
    try { data = await movieArchiveMeta(candidateId); } catch { continue; }
    const built = moviePlayableFor(candidateId, data);
    if (built.ok) return json({ ok: true, movie: built.movie, matches: candidates.length });
  }
  return errorJson("No free full copy found.", 404, "MOVIE_NO_FREE_COPY", { matches: candidates.length });
}

/* ---------- Popular movies (iTunes Store rows, hero, and official trailers) ---------- */

function movieItunesPoster(raw) {
  const url = String(raw || "").trim();
  if (!/^https:\/\//i.test(url)) return "";
  return url.replace(/\/\d+x\d+bb\.(jpg|png)$/i, "/600x900bb.$1");
}

function movieItunesYear(raw) {
  const text = String(raw || "").slice(0, 4);
  return /^\d{4}$/.test(text) ? text : "";
}

function movieItunesTrailer(links) {
  for (const link of (Array.isArray(links) ? links : [])) {
    const attrs = link && link.attributes ? link.attributes : null;
    if (!attrs) continue;
    const href = String(attrs.href || "");
    if (!/^https:\/\//i.test(href)) continue;
    if (/(?:video|m4v|mp4)/i.test(String(attrs.type || "")) || /(?:video|m4v|mp4)/i.test(href)) return href;
  }
  return "";
}

function movieItunesStoreLink(links) {
  for (const link of (Array.isArray(links) ? links : [])) {
    const attrs = link && link.attributes ? link.attributes : null;
    if (!attrs) continue;
    const href = String(attrs.href || "");
    if (/^https:\/\/(?:itunes|music|tv)\.apple\.com\//i.test(href)) return href;
  }
  return "";
}

function movieJustWatchUrl(title, year) {
  const text = `${String(title || "").trim()}${year ? ` ${year}` : ""}`.trim();
  if (!text) return "";
  return `https://www.justwatch.com/us/search?q=${encodeURIComponent(text)}`;
}

function movieItunesRssItem(entry) {
  if (!entry || typeof entry !== "object") return null;
  const title = entry["im:name"] && entry["im:name"].label ? String(entry["im:name"].label) : "";
  if (!title) return null;
  const images = Array.isArray(entry["im:image"]) ? entry["im:image"] : [];
  const artwork = images.length && images[images.length - 1] && images[images.length - 1].label ? images[images.length - 1].label : "";
  const appleId = entry.id && entry.id.attributes && entry.id.attributes["im:id"] ? String(entry.id.attributes["im:id"]) : "";
  const appleUrl = entry.id && entry.id.label && /^https:\/\//i.test(String(entry.id.label)) ? String(entry.id.label) : "";
  const genre = entry.category && entry.category.attributes && entry.category.attributes.label ? String(entry.category.attributes.label).slice(0, 40) : "";
  const desc = entry.summary && entry.summary.label ? stripHtmlText(entry.summary.label).replace(/\s+/g, " ").trim().slice(0, 220) : "";
  const year = movieItunesYear(entry["im:releaseDate"] && entry["im:releaseDate"].label);
  const trailerUrl = movieItunesTrailer(entry.link);
  const watchUrl = appleUrl || movieItunesStoreLink(entry.link);
  return {
    id: appleId || clampString(title, 90),
    title: clampString(title, 90),
    year,
    description: desc,
    genre,
    rating: "",
    poster: movieItunesPoster(artwork),
    trailer: trailerUrl,
    trailerUrl,
    apple: watchUrl,
    appleUrl: watchUrl,
    watchUrl,
    justWatchUrl: movieJustWatchUrl(title, year),
    freeFull: false
  };
}

async function movieItunesRssFeed(genreId, limit) {
  const feedUrl = `https://itunes.apple.com/us/rss/topmovies/limit=${limit}${genreId ? `/genre=${genreId}` : ""}/json`;
  const res = await fetchWithTimeout(feedUrl, {
    method: "GET",
    redirect: "follow",
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, MOVIE_FEED_TIMEOUT_MS);
  if (!res.ok) throw new Error(`itunes rss ${res.status}`);
  const data = await res.json();
  const entryRaw = data && data.feed ? data.feed.entry : null;
  const entries = Array.isArray(entryRaw) ? entryRaw : (entryRaw && typeof entryRaw === "object" ? [entryRaw] : []);
  const items = [];
  const seen = new Set();
  for (const entry of entries) {
    const item = movieItunesRssItem(entry);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  if (MOVIE_ONLY_THIS_YEAR) {
    const year = movieThisYear();
    return items.filter(item => item.year === year);
  }
  return items;
}

async function handleMovieHome(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const genreRaw = String(url.searchParams.get("genre") || "").trim();
  const genre = MOVIE_GENRES.some(g => g.id === genreRaw) ? genreRaw : "";
  const cacheKey = `${genre || "all"}:${movieThisYear()}`;
  const memory = movieHomeCache.get(cacheKey);
  if (memory && Date.now() - memory.at < MOVIE_HOME_CACHE_MS) {
    return json({ ...memory.data, cached: true }, 200, { "Cache-Control": "public, max-age=120" });
  }
  const stored = await kvGetJson(env, `movies:home:${cacheKey}`);
  if (stored && stored.at && Date.now() - Number(stored.at) < MOVIE_HOME_CACHE_MS && stored.data && Array.isArray(stored.data.rows)) {
    movieHomeCache.set(cacheKey, { at: Number(stored.at), data: stored.data });
    return json({ ...stored.data, cached: true }, 200, { "Cache-Control": "public, max-age=120" });
  }
  const jobs = [];
  if (genre) {
    jobs.push(movieItunesRssFeed(genre, 50).then(items => ({ title: `${movieGenreName(genre)} Movies`, items })));
  } else {
    jobs.push(movieItunesRssFeed("", 50).then(items => ({ title: "Trending Movies", items })));
    for (const rowGenre of MOVIE_HOME_ROW_GENRES) {
      jobs.push(movieItunesRssFeed(rowGenre, 16).then(items => ({ title: movieGenreName(rowGenre), items })));
    }
  }
  const settled = await Promise.allSettled(jobs);
  const rows = [];
  for (const result of settled) {
    if (result.status !== "fulfilled" || !result.value.items.length) continue;
    rows.push({ title: result.value.title, items: result.value.items });
  }
  if (!rows.length) {
    return errorJson("Popular movies did not load (the iTunes Store feed did not answer). Try again in a moment.", 502, "MOVIES_FEED_UNAVAILABLE");
  }
  const data = { ok: true, source: "iTunes Store", genre, hero: rows[0].items.slice(0, 5), rows };
  movieHomeCache.set(cacheKey, { at: Date.now(), data });
  await kvPut(env, `movies:home:${cacheKey}`, JSON.stringify({ at: Date.now(), data }), { expirationTtl: MOVIE_HOME_KV_TTL_SECONDS });
  return json(data, 200, { "Cache-Control": "public, max-age=120" });
}

/* ---------- Movie search (iTunes Search API + Wikipedia film pages) ---------- */

async function movieItunesSearchItems(q) {
  const url = `https://itunes.apple.com/search?media=movie&entity=movie&limit=24&term=${encodeURIComponent(q)}`;
  const res = await fetchWithTimeout(url, {
    method: "GET",
    redirect: "follow",
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, MOVIE_FEED_TIMEOUT_MS);
  if (!res.ok) throw new Error(`itunes search ${res.status}`);
  const data = await res.json();
  const results = data && Array.isArray(data.results) ? data.results : [];
  const items = [];
  const seen = new Set();
  for (const r of results) {
    if (!r || typeof r !== "object") continue;
    const title = String(r.trackName || r.collectionName || "").trim();
    if (!title) continue;
    const id = r.trackId != null ? String(r.trackId) : (r.collectionId != null ? String(r.collectionId) : "");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const preview = String(r.previewUrl || "");
    const desc = stripHtmlText(r.longDescription || r.shortDescription || r.description || "").replace(/\s+/g, " ").trim().slice(0, 220);
    const year = movieItunesYear(r.releaseDate);
    const trailerUrl = /^https:\/\//i.test(preview) && /(?:video|m4v|mp4)/i.test(preview) ? preview : "";
    const watchUrl = /^https:\/\//i.test(String(r.trackViewUrl || "")) ? String(r.trackViewUrl) : "";
    items.push({
      id,
      title: clampString(title, 90),
      year,
      description: desc,
      genre: clampString(r.primaryGenreName || "", 40),
      rating: clampString(r.contentAdvisoryRating || "", 12),
      poster: movieItunesPoster(r.artworkUrl100 || r.artworkUrl60 || ""),
      trailer: trailerUrl,
      trailerUrl,
      apple: watchUrl,
      appleUrl: watchUrl,
      watchUrl,
      justWatchUrl: movieJustWatchUrl(title, year),
      freeFull: false,
      source: "itunes"
    });
  }
  return items;
}

function movieWikiItems(data) {
  const pagesRaw = data && data.query && data.query.pages && typeof data.query.pages === "object" ? data.query.pages : null;
  if (!pagesRaw) return [];
  const items = [];
  const seen = new Set();
  for (const key of Object.keys(pagesRaw)) {
    const page = pagesRaw[key];
    if (!page || !page.title || page.pageid == null || seen.has(page.pageid)) continue;
    seen.add(page.pageid);
    const raw = String(page.title);
    const intro = stripHtmlText(page.extract || "").replace(/\s+/g, " ").trim();
    const isFilmPage = /\((?:[^)]*film|movie|[^)]*\d{4}[^)]*)\)/i.test(raw);
    if (!isFilmPage && !/film|movie|directed|starring|animated/i.test(intro)) continue;
    if (/(soundtrack|list of|discography|video game|television series|tv series|animated series|comics|comic book|character|album|franchise)/i.test(raw)) continue;
    if (/comic books published|comic book series/i.test(intro) && !/directed by|starring|film was released/i.test(intro.slice(0, 400))) continue;
    if (/is a (?:superhero|fictional character|character) (?:in|from)/i.test(intro.slice(0, 120)) && !isFilmPage) continue;
    const yearTitle = raw.match(/\((\d{4})/);
    const yearIntro = intro.match(/\b(19\d{2}|20\d{2})\b/);
    const poster = page.thumbnail && page.thumbnail.source && /^https:\/\//i.test(String(page.thumbnail.source)) ? String(page.thumbnail.source) : "";
    const pageUrl = typeof page.fullurl === "string" && /^https:\/\//i.test(page.fullurl) ? page.fullurl : "";
    const filmYear = yearTitle ? yearTitle[1] : (yearIntro ? yearIntro[1] : "");
    const filmTitle = clampString(raw.replace(/\s*\([^)]*\)\s*$/, "").trim() || raw, 90);
    items.push({
      id: `wiki:${page.pageid}`,
      title: filmTitle,
      year: filmYear,
      description: intro.slice(0, 230),
      genre: "",
      rating: "",
      poster,
      trailer: "",
      trailerUrl: "",
      apple: pageUrl,
      appleUrl: pageUrl,
      watchUrl: pageUrl,
      justWatchUrl: movieJustWatchUrl(filmTitle, filmYear),
      freeFull: false,
      source: "wikipedia"
    });
  }
  return items;
}

async function movieWikiSearch(q) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q + " film")}&gsrlimit=30&prop=pageimages|extracts|info&piprop=thumbnail&pithumbsize=600&exintro&explaintext&inprop=url&format=json&origin=*`;
  const res = await fetchWithTimeout(url, {
    method: "GET",
    redirect: "follow",
    headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
  }, MOVIE_FEED_TIMEOUT_MS);
  if (!res.ok) throw new Error(`wikipedia ${res.status}`);
  const data = await res.json();
  return movieWikiItems(data);
}

function movieNormalizeTitle(text) {
  return String(text || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
}

function movieFillFromItunes(item, itunesItems) {
  if (!item || !itunesItems.length) return item;
  if (item.trailer && item.poster && item.year) return item;
  const wanted = movieNormalizeTitle(item.title);
  if (!wanted) return item;
  const match = itunesItems.find(candidate => {
    const name = movieNormalizeTitle(candidate.title);
    if (!name) return false;
    if (name !== wanted && !name.startsWith(wanted) && !wanted.startsWith(name)) return false;
    if (item.year && candidate.year && item.year !== candidate.year) return false;
    return true;
  });
  if (!match) return item;
  const year = item.year || match.year || "";
  return {
    ...item,
    trailer: item.trailer || match.trailer || "",
    trailerUrl: item.trailer || match.trailer || "",
    poster: item.poster || match.poster || "",
    year,
    rating: item.rating || match.rating || "",
    genre: item.genre || match.genre || "",
    watchUrl: item.watchUrl || match.watchUrl || "",
    appleUrl: item.appleUrl || match.appleUrl || "",
    justWatchUrl: movieJustWatchUrl(item.title, year)
  };
}

async function handleMovieFind(request, env, url) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const q = clampString(url.searchParams.get("q") || "", 80).replace(/\s+/g, " ").trim();
  if (!q) return json({ ok: true, query: "", items: [] });
  const [itunesResult, wikiResult] = await Promise.allSettled([movieItunesSearchItems(q), movieWikiSearch(q)]);
  if (itunesResult.status === "rejected" && wikiResult.status === "rejected") {
    return errorJson("Movie search did not load. Try again in a moment.", 502, "MOVIES_SEARCH_UNAVAILABLE");
  }
  const itunesItems = itunesResult.status === "fulfilled" ? itunesResult.value : [];
  const wikiItems = wikiResult.status === "fulfilled" ? wikiResult.value : [];
  const items = [];
  const seen = new Set();
  for (const item of itunesItems) {
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  for (const wiki of wikiItems) {
    if (!wiki) continue;
    const filled = movieFillFromItunes(wiki, itunesItems);
    const key = String(filled.id || "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    items.push(filled);
  }
  return json({ ok: true, query: q, items: items.slice(0, 60) });
}

/* ---------- Multi-AI (free endpoints, optional user keys, automatic failover) ---------- */

const MODEL_SYSTEM_PROMPTS = {
  fast: "You are Nexus's Fast General AI. Give concise, accurate, friendly answers. Use Markdown when it helps.",
  vision: "You are Nexus's Vision & Screenshot Pro. Inspect the attached screenshot or image carefully. Describe what is visible, read important text, identify errors or UI details, and give practical next steps. Never invent details that are not visible.",
  reasoning: "You are a patient homework and study helper. Break problems into clear steps, show your reasoning, check your work, and finish with a direct answer. Be honest when something is uncertain.",
  coding: "You are a senior full-stack engineer. Give working, production-ready code and concise explanations. Mention important edge cases, security concerns, and how to test the result.",
  image: "You turn ideas into a clear, safe, visually descriptive image prompt."
};

function cleanKeyHeader(value) {
  return clampString(value || "", 512).trim();
}

function sanitizeAiMessages(input) {
  const src = Array.isArray(input) ? input.slice(-14) : [];
  const out = [];
  for (const item of src) {
    if (!item || typeof item !== "object") continue;
    const role = item.role === "assistant" ? "assistant" : (item.role === "system" ? "system" : "user");
    const content = clampString(typeof item.content === "string" ? item.content : "", 6000).trim();
    if (!content) continue;
    out.push({ role, content });
  }
  while (out.length && out[0].role === "assistant") out.shift();
  let total = 0;
  const trimmed = [];
  for (let i = out.length - 1; i >= 0; i--) {
    const len = out[i].content.length;
    if (trimmed.length >= 12 || (total + len > 12000 && trimmed.length)) break;
    trimmed.unshift(out[i]);
    total += len;
  }
  return trimmed;
}

function lastUserMessage(messages) {
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return messages[i];
  return null;
}

function validateAiImage(value) {
  const image = typeof value === "string" ? value.trim() : "";
  if (!image) return "";
  if (!/^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(image)) {
    const err = new Error("Attached image must be a base64 PNG, JPEG, WebP, or GIF data URL.");
    err.status = 400; err.code = "INVALID_IMAGE";
    throw err;
  }
  if (image.length > 5_000_000) {
    const err = new Error("Attached image is too large. Keep it under about 3.5 MB.");
    err.status = 413; err.code = "IMAGE_TOO_LARGE";
    throw err;
  }
  return image;
}

function imageMimeAndData(image) {
  const comma = image.indexOf(",");
  if (comma < 0) return { mime: "image/jpeg", data: "" };
  const mimeMatch = image.slice(0, comma).match(/^data:([^;]+)/i);
  return { mime: mimeMatch ? mimeMatch[1] : "image/jpeg", data: image.slice(comma + 1).replace(/\s+/g, "") };
}

function buildOpenAiMessages(messages, image, includeSystem = true) {
  const lastUserIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return i;
    return -1;
  })();
  return messages
    .map((m, originalIndex) => ({ m, originalIndex }))
    .filter(({ m }) => includeSystem || m.role !== "system")
    .map(({ m, originalIndex }) => {
      if (originalIndex === lastUserIndex && image) {
        return {
          role: m.role,
          content: [
            { type: "text", text: m.content || "Analyze this image." },
            { type: "image_url", image_url: { url: image } }
          ]
        };
      }
      return { role: m.role, content: m.content };
    });
}

function parseOpenAiContent(data) {
  const message = data && data.choices && data.choices[0] && data.choices[0].message;
  let content = message && message.content;
  if (content == null && data && data.choices && data.choices[0]) content = data.choices[0].text;
  if (Array.isArray(content)) content = content.map(part => typeof part === "string" ? part : (part && (part.text || part.content)) || "").join("");
  return String(content || "").trim();
}

async function providerHttpError(res, provider) {
  let detail = "";
  try {
    const raw = await res.text();
    const parsed = safeJsonParse(raw, null);
    detail = parsed && (parsed.error?.message || parsed.error || parsed.message || parsed.detail) || raw;
  } catch {}
  detail = clampString(detail, 280).replace(/\s+/g, " ");
  const err = new Error(`${provider} returned ${res.status}${detail ? `: ${detail}` : ""}`);
  err.status = res.status;
  err.retryAfter = res.headers.get("retry-after");
  throw err;
}

async function callOpenAiCompatible(endpoint, options, provider, timeoutMs = 14000) {
  const res = await fetchWithTimeout(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "User-Agent": DESKTOP_UA,
      ...(options.headers || {})
    },
    body: JSON.stringify(options.body),
    redirect: "follow"
  }, timeoutMs);
  if (!res.ok) await providerHttpError(res, provider);
  const payload = await res.json();
  const text = parseOpenAiContent(payload);
  if (!text) throw new Error(`${provider} returned an empty answer`);
  return { text, provider, model: payload.model || options.modelLabel || "" };
}

function withTimeout(promise, timeoutMs, label = "provider") {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function workersAiResponseText(out) {
  return String(
    out && (out.response || out.result?.response || out.choices?.[0]?.message?.content || out.description) || ""
  ).trim();
}

async function tryWorkersAi(env, model, messages, image) {
  if (!env || !env.AI || typeof env.AI.run !== "function") throw new Error("Workers AI binding is not configured");
  if (image) {
    const lastUserIndex = (() => {
      for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return i;
      return -1;
    })();
    const visionMessages = messages.map((m, index) => {
      if (index === lastUserIndex) {
        return {
          role: "user",
          content: [
            { type: "text", text: m.content || "Analyze this screenshot." },
            { type: "image_url", image_url: { url: image } }
          ]
        };
      }
      return { role: m.role, content: m.content };
    });
    let lastVisionError = null;
    for (const visionModel of ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct"]) {
      try {
        const out = await withTimeout(env.AI.run(visionModel, { messages: visionMessages, max_tokens: 640 }), 15000, "Workers AI");
        const text = workersAiResponseText(out);
        if (!text) throw new Error("Workers AI returned an empty description");
        return { text, provider: "Cloudflare Workers AI", model: visionModel };
      } catch (err) {
        lastVisionError = err;
      }
    }
    throw lastVisionError || new Error("Workers AI vision failed");
  }
  const preferred = model.id === "reasoning"
    ? ["@cf/openai/gpt-oss-120b", "@cf/openai/gpt-oss-20b"]
    : (model.id === "coding"
      ? ["@cf/qwen/qwen2.5-coder-32b-instruct", "@cf/openai/gpt-oss-20b"]
      : ["@cf/openai/gpt-oss-20b"]);
  const aiMessages = messages.map(m => ({ role: m.role, content: m.content }));
  let lastError = null;
  for (const aiModel of preferred) {
    try {
      const out = await withTimeout(env.AI.run(aiModel, { messages: aiMessages, max_tokens: model.id === "reasoning" ? 900 : 640 }), 15000, "Workers AI");
      const text = workersAiResponseText(out);
      if (!text) throw new Error("Workers AI returned an empty answer");
      return { text, provider: "Cloudflare Workers AI", model: aiModel };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Workers AI failed");
}

async function tryGemini(env, key, model, messages, image, preferredModel = "") {
  if (!key) throw new Error("No Gemini key");
  const systemText = messages.filter(m => m.role === "system").map(m => m.content).join("\n").trim();
  const contents = [];
  let lastUserId = -1;
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") { lastUserId = i; break; }
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role === "system") continue;
    const role = m.role === "assistant" ? "model" : "user";
    const parts = [{ text: m.content }];
    if (i === lastUserId && image) {
      const { mime, data } = imageMimeAndData(image);
      parts.push({ inline_data: { mime_type: mime, data } });
    }
    contents.push({ role, parts });
  }
  if (!contents.length) throw new Error("No user message for Gemini");
  const requestBody = {
    contents,
    systemInstruction: systemText ? { parts: [{ text: systemText }] } : undefined,
    generationConfig: { temperature: 0.65, maxOutputTokens: model.id === "reasoning" ? 1800 : 1400 }
  };
  if (!requestBody.systemInstruction) delete requestBody.systemInstruction;
  const preferred = String(preferredModel || env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const candidates = [...new Set([preferred, env.GEMINI_MODEL, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"].filter(Boolean))];
  let lastError;
  for (const candidate of candidates) {
    const res = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key, "User-Agent": DESKTOP_UA },
      body: JSON.stringify(requestBody),
      redirect: "follow"
    }, 12000);
    if (!res.ok) {
      if (res.status === 404 && candidate !== candidates[candidates.length - 1]) { lastError = new Error(`Gemini model ${candidate} not found`); continue; }
      await providerHttpError(res, "Gemini");
    }
    const data = await res.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map(p => p.text || "").join("").trim() : "";
    if (!text) {
      const reason = data && data.candidates && data.candidates[0] && data.candidates[0].finishReason;
      throw new Error(`Gemini returned no text${reason ? ` (${reason})` : ""}`);
    }
    return { text, provider: "Google Gemini", model: candidate };
  }
  throw lastError || new Error("Gemini did not respond");
}

async function tryHuggingFace(env, token, model, messages, image) {
  if (!token) throw new Error("No Hugging Face token");
  const hfModel = image
    ? String(env.HF_VISION_MODEL || "Qwen/Qwen2.5-VL-7B-Instruct")
    : (model.id === "reasoning"
      ? String(env.HF_REASONING_MODEL || "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B")
      : (model.id === "coding"
        ? String(env.HF_CODING_MODEL || "Qwen/Qwen2.5-Coder-32B-Instruct")
        : String(env.HF_TEXT_MODEL || "meta-llama/Llama-3.1-8B-Instruct")));
  const body = {
    model: hfModel,
    messages: buildOpenAiMessages(messages, image),
    max_tokens: model.id === "reasoning" ? 1200 : 900,
    temperature: 0.6,
    stream: false
  };
  return callOpenAiCompatible("https://router.huggingface.co/v1/chat/completions", {
    headers: { "Authorization": `Bearer ${token}` },
    body, modelLabel: hfModel
  }, "Hugging Face", 12000);
}

async function tryPollinationsKey(env, token, model, messages, image) {
  if (!token) throw new Error("No Pollinations key");
  const body = {
    model: String(env.POLLINATIONS_MODEL || "openai"),
    messages: buildOpenAiMessages(messages, image),
    max_tokens: model.id === "reasoning" ? 1400 : 1000,
    temperature: 0.6
  };
  return callOpenAiCompatible("https://gen.pollinations.ai/v1/chat/completions", {
    headers: { "Authorization": `Bearer ${token}` },
    body, modelLabel: body.model
  }, "Pollinations", 12000);
}

async function tryPollinationsFree(model, messages, image) {
  if (image) {
    const body = {
      model: "openai-fast",
      messages: buildOpenAiMessages(messages, image),
      max_tokens: 900
    };
    return callOpenAiCompatible("https://text.pollinations.ai/openai", { body, modelLabel: "openai-fast" }, "Pollinations Free", 10000);
  }
  const body = { messages: buildOpenAiMessages(messages, "").map(m => ({ role: m.role, content: m.content })) };
  const res = await fetchWithTimeout("https://text.pollinations.ai/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "text/plain", "User-Agent": DESKTOP_UA },
    body: JSON.stringify(body),
    redirect: "follow"
  }, 10000);
  if (!res.ok) await providerHttpError(res, "Pollinations Free");
  const text = (await res.text()).trim();
  if (!text) throw new Error("Pollinations Free returned an empty answer");
  return { text, provider: "Pollinations Free", model: "openai-fast" };
}

async function tryKiloGateway(model, messages, image) {
  if (image) throw new Error("Kilo Gateway has no vision model");
  const body = {
    model: "nvidia/nemotron-3.5-lightning:free",
    messages: buildOpenAiMessages(messages, "").map(m => ({ role: m.role, content: m.content })),
    max_tokens: 1000,
    temperature: 0.6,
    stream: false
  };
  return callOpenAiCompatible("https://ai-gateway.kilo.ai/api/v1/chat/completions", {
    body, modelLabel: "nvidia/nemotron-3.5-lightning:free"
  }, "Kilo Gateway", 12000);
}

async function tryLlm7(token, model, messages, image) {
  const body = {
    model: "gemma4:31b",
    messages: buildOpenAiMessages(messages, image),
    max_tokens: 1000,
    temperature: 0.6,
    stream: false
  };
  return callOpenAiCompatible("https://api.llm7.io/v1/chat/completions", {
    headers: { "Authorization": `Bearer ${token || "unused"}` },
    body, modelLabel: "gemma4:31b"
  }, "LLM7", 10000);
}

async function tryLlm7Model(token, modelId, messages) {
  const body = {
    model: modelId,
    messages: buildOpenAiMessages(messages, "").map(m => ({ role: m.role, content: m.content })),
    max_tokens: 1000,
    temperature: 0.6,
    stream: false
  };
  return callOpenAiCompatible("https://api.llm7.io/v1/chat/completions", {
    headers: { "Authorization": `Bearer ${token || "unused"}` },
    body, modelLabel: modelId
  }, "LLM7", 12000);
}

function parseFreebuffContent(data) {
  const openAi = parseOpenAiContent(data);
  if (openAi) return openAi;
  if (data && typeof data === "object") {
    if (typeof data.text === "string" && data.text.trim()) return data.text.trim();
    if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
    if (typeof data.result === "string" && data.result.trim()) return data.result.trim();
    if (data.message && typeof data.message === "object" && typeof data.message.content === "string") return data.message.content.trim();
    if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
  }
  return "";
}

async function tryFreebuff(token, modelId, agentId, messages) {
  if (!token) throw new Error("No Freebuff token — add one in Settings");
  if (!modelId) throw new Error("No Freebuff model");
  if (!agentId) throw new Error(`No Freebuff agent for ${modelId}`);
  const body = {
    model: modelId,
    agent: agentId,
    messages: buildOpenAiMessages(messages, ""),
    max_tokens: 1200,
    stream: false
  };
  const res = await fetchWithTimeout("https://codebuff.com/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "User-Agent": DESKTOP_UA,
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(body),
    redirect: "follow"
  }, 25000);
  if (!res.ok) {
    let detail = "";
    try {
      const raw = await res.text();
      const parsed = safeJsonParse(raw, null);
      detail = parsed && (parsed.error?.message || parsed.error || parsed.message || parsed.detail) || raw;
    } catch {}
    detail = clampString(detail, 240).replace(/\s+/g, " ");
    if (res.status === 429) {
      const rawRetry = res.headers.get("retry-after");
      let retryAfter = Number(rawRetry);
      if (!Number.isFinite(retryAfter) || retryAfter < 1) retryAfter = 15;
      retryAfter = Math.min(Math.max(Math.ceil(retryAfter), 1), 900);
      const err = new Error("Freebuff is at its request limit");
      err.status = 429;
      err.code = "FREEBUFF_RATE_LIMIT";
      err.retryAfter = retryAfter;
      throw err;
    }
    const err = new Error(`Freebuff returned ${res.status}${detail ? `: ${detail}` : ""}`);
    err.status = res.status;
    throw err;
  }
  let raw = "";
  try { raw = await res.text(); } catch {}
  const payload = safeJsonParse(raw, null);
  const text = payload ? parseFreebuffContent(payload) : String(raw || "").trim();
  if (!text) throw new Error("Freebuff returned an empty answer");
  return { text, provider: "Freebuff", model: modelId };
}

async function tryPollinationsGen(token, modelId, messages, image) {
  const body = {
    model: modelId,
    messages: buildOpenAiMessages(messages, image),
    max_tokens: 1000,
    stream: false
  };
  return callOpenAiCompatible("https://gen.pollinations.ai/v1/chat/completions", {
    headers: { "Authorization": `Bearer ${token}` },
    body, modelLabel: modelId
  }, "Pollinations", 12000);
}

async function tryWorkersAiModel(env, aiModel, messages, image) {
  if (!env || !env.AI || typeof env.AI.run !== "function") throw new Error("Workers AI binding is not configured");
  let payload;
  if (image) {
    const lastUserIndex = (() => {
      for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return i;
      return -1;
    })();
    payload = {
      messages: messages.map((m, index) => index === lastUserIndex
        ? { role: "user", content: [{ type: "text", text: m.content || "Analyze this screenshot." }, { type: "image_url", image_url: { url: image } }] }
        : { role: m.role, content: m.content }),
      max_tokens: 640
    };
  } else {
    payload = { messages: messages.map(m => ({ role: m.role, content: m.content })), max_tokens: 800 };
  }
  const out = await withTimeout(env.AI.run(aiModel, payload), 15000, "Workers AI");
  const text = workersAiResponseText(out);
  if (!text) throw new Error("Workers AI returned an empty answer");
  return { text, provider: "Cloudflare Workers AI", model: aiModel };
}

function bytesToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < arr.length; i += chunk) {
    binary += String.fromCharCode.apply(null, arr.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function imageDataUrl(base64, mime = "image/jpeg") {
  const clean = String(base64 || "").replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "").replace(/\s+/g, "");
  if (!clean) return "";
  return `data:${mime || "image/jpeg"};base64,${clean}`;
}

async function generateWorkersAiImage(env, prompt) {
  if (!env || !env.AI || typeof env.AI.run !== "function") throw new Error("Workers AI image binding is not configured");
  let lastError = null;
  for (const aiModel of ["@cf/black-forest-labs/flux-1-schnell", "@cf/black-forest-labs/flux-2-klein-4b"]) {
    try {
      const out = await withTimeout(env.AI.run(aiModel, { prompt, steps: 4 }), 26000, "Workers AI image");
      const raw = out && (out.image || (Array.isArray(out.images) ? out.images[0] : "") || (out.result && out.result.image) || "");
      const base64 = typeof raw === "string" ? raw : (raw && raw.base64) || "";
      const dataUrl = imageDataUrl(base64, "image/jpeg");
      if (!dataUrl) throw new Error("Workers AI returned no image");
      return {
        type: "image",
        images: [{ url: dataUrl, alt: clampString(prompt, 180) }],
        provider: "Cloudflare Workers AI",
        model: aiModel
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Workers AI image failed");
}

async function generatePollinationsImage(prompt, env, ctx) {
  const seed = Math.floor(Math.random() * 1_000_000);
  const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&seed=${seed}&nologo=true&safe=true`;
  let upstream;
  try {
    upstream = await fetchWithTimeout(imageUrl, {
      method: "GET",
      headers: { "User-Agent": DESKTOP_UA, "Accept": "image/*" },
      redirect: "follow"
    }, 20000);
  } catch (err) {
    const e = new Error("The free image generator did not answer in time. Try again in a moment.");
    e.status = 504; e.code = "IMAGE_TIMEOUT";
    throw e;
  }
  const type = (upstream.headers.get("content-type") || "").toLowerCase();
  if (upstream.status === 402 || upstream.status === 429) {
    const raw = upstream.headers.get("retry-after");
    const parsed = raw ? Number(raw) : NaN;
    let retryAfter = Number.isFinite(parsed) && parsed > 0 ? Math.ceil(parsed) : 45;
    if (retryAfter > 90) retryAfter = 90;
    const e = new Error(`The free image generator is cooling down. Try again in about ${retryAfter} seconds.`);
    e.status = 429; e.code = "IMAGE_RATE_LIMIT"; e.retryAfter = retryAfter;
    throw e;
  }
  if (!upstream.ok || !type.startsWith("image/")) throw new Error(`Pollinations image returned ${upstream.status}`);
  const buf = await upstream.arrayBuffer();
  if (!buf || buf.byteLength < 64) throw new Error("Pollinations image was empty");
  const mime = type.split(";")[0].trim() || "image/jpeg";
  return {
    type: "image",
    images: [{ url: imageDataUrl(bytesToBase64(buf), mime), alt: clampString(prompt, 180), sourceUrl: imageUrl }],
    provider: "Pollinations Image",
    model: "Image Generator"
  };
}

/* ---------- Free AI model catalog (100+ models, no credits needed) ---------- */

const WORKERS_AI_TEXT_MODELS = [
  ["@cf/openai/gpt-oss-120b", "GPT-OSS 120B"],
  ["@cf/openai/gpt-oss-20b", "GPT-OSS 20B"],
  ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "Llama 3.3 70B"],
  ["@cf/meta/llama-4-scout-17b-16e-instruct", "Llama 4 Scout"],
  ["@cf/meta/llama-3.2-11b-vision-instruct", "Llama 3.2 Vision 11B"],
  ["@cf/meta/llama-3.1-8b-instruct", "Llama 3.1 8B"],
  ["@cf/meta/llama-guard-3-8b", "Llama Guard 3 8B"],
  ["@cf/mistralai/mistral-small-3.1-24b-instruct", "Mistral Small 3.1 24B"],
  ["@cf/mistral/mistral-7b-instruct-v0.2-lora", "Mistral 7B"],
  ["@cf/qwen/qwen2.5-coder-32b-instruct", "Qwen 2.5 Coder 32B"],
  ["@cf/qwen/qwen3-30b-a3b-fp8", "Qwen 3 30B"],
  ["@cf/qwen/qwq-32b", "QwQ 32B"],
  ["@cf/qwen/qwen3.8-27b", "Qwen 3.8 27B"],
  ["@cf/deepseek-ai/deepseek-r1-distill-qwen-32b", "DeepSeek R1 Distill 32B"],
  ["@cf/deepseek-ai/deepseek-v4.1-flash-1017", "DeepSeek V4.1 Flash"],
  ["@cf/deepseek-ai/deepseek-v4.1-flash-1214", "DeepSeek V4.1 Flash 1214"],
  ["@cf/google/gemma-3-12b-it", "Gemma 3 12B"],
  ["@cf/google/gemma-4-26b-a4b-it", "Gemma 4 26B"],
  ["@cf/zai/glm-4.7-flash", "GLM 4.7 Flash"],
  ["@cf/zai/glm-5.3", "GLM 5.3"],
  ["@cf/ibm-granite/granite-4.0-h-micro", "Granite 4 Micro"],
  ["@cf/thinkingmachines/inkling-2-small", "Inkling 2 Small"],
  ["@cf/nvidia/nemotron-3.5-super-vl", "Nemotron 3.5 Super VL"],
  ["@cf/swiss-ai/apertus-v1.5-8b", "Apertus 8B"],
  ["@cf/utter-project/eurollm-9b-it", "EuroLLM 9B"],
  ["@cf/aisingapore/gemma-sea-lion-v4-27b-it", "SEA-LION 27B"],
  ["@cf/daily-co/phonellm-mini-alpha-2", "PhoneLLM Mini"]
];

const LLM7_FREE_MODELS = [
  ["gemma4:31b", "Gemma 4 31B"],
  ["gpt-oss:120b", "GPT-OSS 120B (LLM7)"],
  ["gpt-oss:20b", "GPT-OSS 20B (LLM7)"],
  ["kimi-k2.7-code", "Kimi K2.7 Code"],
  ["minimax-m3", "MiniMax M3"],
  ["mistral-Nemo-Instruct-2407", "Mistral Nemo"]
];

const GEMINI_FREE_MODELS = [
  ["gemini-2.5-flash", "Gemini 2.5 Flash"],
  ["gemini-2.5-flash-lite", "Gemini 2.5 Flash Lite"],
  ["gemini-2.5-pro", "Gemini 2.5 Pro"],
  ["gemini-2.0-flash", "Gemini 2.0 Flash"],
  ["gemini-2.0-flash-lite", "Gemini 2.0 Flash Lite"]
];

// Freebuff's free models and the agent each one runs under, taken from
// CodebuffAI/codebuff's common/src/constants/free-agents.ts
// (FREEBUFF_WEB_BASE3_AGENT_ID_BY_MODEL + FREEBUFF_CLI_BASE3_AGENT_ID_BY_MODEL).
// Requests go to https://codebuff.com/api/v1/chat/completions with the user's
// own Freebuff token and the model's agent. The token lives in this browser
// (Settings) and is sent as X-Portal-Freebuff, never committed.
const FREEBUFF_FREE_MODELS = [
  ["deepseek/deepseek-v4-flash", "base3-free-deepseek-flash", "DeepSeek V4 Flash"],
  ["deepseek/deepseek-v4-pro", "base3-free-deepseek", "DeepSeek V4 Pro"],
  ["deepseek/deepseek-v4-flash-fast", "base3-fast-free-deepseek-flash", "DeepSeek V4 Flash (Fast mode)"],
  ["mimo/mimo-v2.5", "base3-free-mimo", "MiMo V2.5"],
  ["mimo/mimo-v2.6-pro", "base3-free-mimo-2-6-pro", "MiMo V2.6 Pro"],
  ["minimax/minimax-m3", "base3-free-minimax-m3", "MiniMax M3"],
  ["openai/gpt-5.6-luna", "base3-free-luna", "GPT-5.6 Luna"],
  ["openai/gpt-6-luna", "base3-free-luna-6", "GPT-6 Luna"],
  ["openai/gpt-6.1-sol", "base3-free-gpt-6-1-sol", "GPT-6.1 Sol"],
  ["openai/gpt-6.1-terra", "base3-free-gpt-6-1-terra", "GPT-6.1 Terra"],
  ["google/gemini-4-argon", "base3-free-gemini-4-argon", "Gemini 4 Argon"],
  ["google/gemini-3.8-flash", "base3-free-gemini-3-8-flash", "Gemini 3.8 Flash"],
  ["z-ai/glm-5.2", "base3-free-glm", "GLM 5.2"],
  ["z-ai/glm-5.3-flash", "base3-free-glm-5-3-flash", "GLM 5.3 Flash"],
  ["crof/kimi-k3-eco", "base3-free-kimi-k3-eco", "Kimi K3 Eco"],
  ["openai/gpt-5.6-luna-es", "base3-free-luna-es", "GPT-5.6 Luna ES"],
  ["meta/muse-spark-1.2-contributor", "base3-free-muse-spark", "Muse Spark 1.2"],
  ["meta/muse-spark-1.3-contributor", "base3-free-muse-spark-1-3", "Muse Spark 1.3"],
  ["stealth/ox-alpha", "base3-free-ox-alpha", "Ox Alpha"],
  ["upstage/solar-pro4", "base3-free-solar-pro4", "Solar Pro 4"],
  ["upstage/solar-mini4", "base3-free-solar-mini4", "Solar Mini 4"],
  ["stealth/space-bunny-alpha", "base3-free-space-bunny-alpha", "Space Bunny Alpha"]
];
const FREEBUFF_AGENT_BY_MODEL = Object.fromEntries(FREEBUFF_FREE_MODELS.map(([modelId, agentId]) => [modelId, agentId]));

const genModelsCache = { at: 0, list: [] };

async function fetchPollinationsGenModels() {
  if (genModelsCache.list.length && Date.now() - genModelsCache.at < 30 * 60 * 1000) return genModelsCache.list;
  try {
    const res = await fetchWithTimeout("https://gen.pollinations.ai/v1/models", {
      headers: { "Accept": "application/json", "User-Agent": DESKTOP_UA }
    }, 9000);
    if (!res.ok) return genModelsCache.list;
    const data = await res.json();
    const list = (Array.isArray(data.data) ? data.data : [])
      .filter(m => m && m.category === "text" && m.paid_only === false && typeof m.id === "string")
      .map(m => ({
        id: `pgen:${m.id}`,
        name: clampString(String(m.title || m.id), 60),
        provider: "Pollinations Free",
        description: clampString(String(m.description || "Free Pollinations model"), 110),
        kind: "text",
        free: true,
        needsKey: "pollinations",
        community: m.community === true
      }));
    list.sort((a, b) => Number(a.community) - Number(b.community) || a.name.localeCompare(b.name));
    if (list.length) genModelsCache.list = list;
    genModelsCache.at = Date.now();
    return genModelsCache.list;
  } catch {
    return genModelsCache.list;
  }
}

async function handleAiModels(request, env) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const out = [];
  const seen = new Set();
  const add = (m) => { if (!m || !m.id || seen.has(m.id)) return; seen.add(m.id); out.push(m); };
  (catalog.ai?.models || []).forEach(m => add({ id: m.id, name: m.name || m.id, provider: "Nexus", description: m.description || "", kind: m.kind || "text", free: true }));
  WORKERS_AI_TEXT_MODELS.forEach(([id, name]) => add({ id: `wa:${id}`, name, provider: "Cloudflare Workers AI", description: "Free with the Worker's Workers AI binding — no key, no credits.", kind: "text", free: true }));
  LLM7_FREE_MODELS.forEach(([id, name]) => add({ id: `llm7:${id}`, name, provider: "LLM7 Free", description: "Free LLM7 model — no key, no credits.", kind: "text", free: true }));
  GEMINI_FREE_MODELS.forEach(([id, name]) => add({ id: `gemini:${id}`, name, provider: "Google Gemini", description: "Gemini free tier — add a free Google AI Studio key in Settings (no billing).", kind: "text", free: true, needsKey: "gemini" }));
  FREEBUFF_FREE_MODELS.forEach(([modelId, , name]) => add({ id: `freebuff:${modelId}`, name, provider: "Freebuff", description: "Free Freebuff model — add a token from a free freebuff.com account in Settings (no credits, request-limited).", kind: "text", free: true, needsKey: "freebuff" }));
  (await fetchPollinationsGenModels()).forEach(m => add(m));
  return json({ ok: true, version: VERSION, total: out.length, models: out });
}

/* ---------- Short response cache for repeated text questions (KV-backed) ---------- */

const AI_CACHE_PREFIX = "aicache:";
const AI_CACHE_TTL_SECONDS = 15 * 60;

async function aiCacheKey(modelId, messages) {
  try {
    const raw = JSON.stringify({ m: String(modelId || ""), msgs: messages });
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(raw)));
    return `${AI_CACHE_PREFIX}${b64url(digest)}`;
  } catch {
    return "";
  }
}

async function handleAiChat(request, env, ctx) {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const tier = auth.tier;
  let body;
  try { body = await readJsonBody(request, MAX_JSON_BYTES); }
  catch (err) { return errorJson(err.message || "Invalid request.", err.status || 400, err.code || "BAD_REQUEST"); }

  const models = catalog.ai?.models || [];
  const requestedModel = clampString(String(body.model || "fast"), 160).trim();
  let model = models.find(m => m.id === requestedModel) || models.find(m => m.id === "fast") || { id: "fast", name: "Fast General AI", kind: "text", icon: "zap" };
  let modelPromptKey = MODEL_SYSTEM_PROMPTS[model.id] ? model.id : "fast";
  const providerPrefix = requestedModel.startsWith("freebuff:") ? "freebuff" : (requestedModel.startsWith("wa:") ? "wa" : (requestedModel.startsWith("llm7:") ? "llm7" : (requestedModel.startsWith("gemini:") ? "gemini" : (requestedModel.startsWith("pgen:") ? "pgen" : ""))));
  const providerModel = providerPrefix ? requestedModel.slice(providerPrefix.length + 1).trim() : "";
  if (providerPrefix && providerModel) {
    const providerLabel = { wa: "Cloudflare Workers AI", llm7: "LLM7 Free", gemini: "Google Gemini", pgen: "Pollinations Free", freebuff: "Freebuff" }[providerPrefix];
    const freebuffEntry = providerPrefix === "freebuff" ? FREEBUFF_FREE_MODELS.find(([id]) => id === providerModel) : null;
    const shortName = freebuffEntry ? freebuffEntry[2] : providerModel.split("/").pop().replace(/^@cf\//, "").replace(/^@/, "");
    model = { id: requestedModel, name: shortName, kind: "text", icon: "bot", provider: providerLabel };
    modelPromptKey = /reason|coder|thinking|deepseek|qwq|r1|o1|o3|sol|astra/i.test(providerModel) ? "reasoning" : (/cod/i.test(providerModel) ? "coding" : "fast");
  }
  const rawImage = typeof body.image === "string" ? body.image : "";
  let image = "";
  try { image = validateAiImage(rawImage); }
  catch (err) { return errorJson(err.message, err.status || 400, err.code || "INVALID_IMAGE"); }

  const rawMessages = sanitizeAiMessages(body.messages);
  const finalUser = lastUserMessage(rawMessages);
  if (!finalUser) return errorJson("Write a message first.", 400, "EMPTY_PROMPT");

  const keys = {
    gemini: cleanKeyHeader(request.headers.get("X-Portal-Gemini")),
    hf: cleanKeyHeader(request.headers.get("X-Portal-HF")),
    pollinations: cleanKeyHeader(request.headers.get("X-Portal-Pollinations")),
    llm7: cleanKeyHeader(request.headers.get("X-Portal-LLM7")),
    freebuff: clampString(request.headers.get("X-Portal-Freebuff") || "", 2048).trim()
  };

  const isImageModel = model.kind === "image" || model.id === "image";
  const textMessages = [{ role: "system", content: MODEL_SYSTEM_PROMPTS[modelPromptKey] || MODEL_SYSTEM_PROMPTS.fast }, ...rawMessages];
  const cacheKey = (image || isImageModel) ? "" : await aiCacheKey(model.id, textMessages);
  if (cacheKey) {
    try {
      const cached = await kvGetJson(env, cacheKey);
      if (cached && typeof cached.text === "string" && cached.text.trim()) {
        return json({
          ok: true, type: "text", text: cached.text, cached: true,
          model: model.id, modelName: model.name || model.id,
          provider: typeof cached.provider === "string" && cached.provider ? cached.provider : "AI",
          providerModel: typeof cached.providerModel === "string" ? cached.providerModel : null,
          usage: await usageSnapshot(env, auth.email, tier, "ai"),
          tier, tierLabel: tierDefinition(tier).label
        });
      }
    } catch {}
  }

  const limits = tierDefinition(tier).aiDaily;
  if (limits != null) {
    const used = await getUsage(env, auth.email, "ai");
    if (used >= limits) {
      return json({
        ok: false, code: "DAILY_LIMIT", kind: "ai",
        error: `Daily AI limit reached (${limits} messages on ${tierDefinition(tier).label}). B-Tier has unlimited AI.`,
        limit: limits, used, remaining: 0, resetAt: nextUtcMidnight()
      }, 429);
    }
  }

  const finishUsage = async () => {
    if (limits == null) {
      return { kind: "ai", limit: null, used: null, remaining: null, resetAt: nextUtcMidnight() };
    }
    const used = await incrementUsage(env, auth.email, "ai");
    return { kind: "ai", limit: limits, used, remaining: Math.max(0, limits - used), resetAt: nextUtcMidnight() };
  };

  if (model.kind === "image" || model.id === "image") {
    const prompt = clampString(finalUser.content, 1500).trim();
    if (!prompt) return errorJson("Describe the image you want to generate.", 400, "EMPTY_PROMPT");
    const imageAttempts = [];
    if (env && env.AI && typeof env.AI.run === "function") imageAttempts.push({ name: "Workers AI image", run: () => generateWorkersAiImage(env, prompt) });
    imageAttempts.push({ name: "Pollinations Image", run: () => generatePollinationsImage(prompt, env, ctx) });
    let lastImageError = null;
    for (const attempt of imageAttempts) {
      try {
        const result = await attempt.run();
        const usage = await finishUsage();
        addActivity("ai", `${auth.email} generated an image`, auth.email, { model: "image", tier, provider: result.provider });
        return json({
          ok: true, ...result,
          prompt: clampString(prompt, 300),
          usage,
          tier, tierLabel: tierDefinition(tier).label
        });
      } catch (err) {
        lastImageError = err;
      }
    }
    if (lastImageError && lastImageError.code === "IMAGE_RATE_LIMIT") {
      return json({
        ok: false, code: "IMAGE_RATE_LIMIT", error: lastImageError.message,
        retryAfter: lastImageError.retryAfter || 45, usage: await usageSnapshot(env, auth.email, tier, "ai")
      }, 429);
    }
    return errorJson("The image generator is unavailable right now. Try again in a moment.", 502, "IMAGE_UNAVAILABLE");
  }

  if (image && model.kind !== "vision" && !providerPrefix) {
    model = models.find(m => m.id === "vision") || model;
  }
  const modelMessages = textMessages;

  const attempts = [];
  if (providerPrefix === "freebuff" && !image) {
    attempts.push({ name: "Freebuff", run: () => tryFreebuff(keys.freebuff, providerModel, FREEBUFF_AGENT_BY_MODEL[providerModel], modelMessages) });
  }
  if (providerPrefix === "wa" && env && env.AI && typeof env.AI.run === "function") {
    attempts.push({ name: "Cloudflare Workers AI", run: () => tryWorkersAiModel(env, providerModel, modelMessages, image) });
  }
  if (providerPrefix === "llm7" && !image) {
    attempts.push({ name: "LLM7", run: () => tryLlm7Model(keys.llm7, providerModel, modelMessages) });
  }
  if (providerPrefix === "gemini" && keys.gemini) {
    attempts.push({ name: "Google Gemini", run: () => tryGemini(env, keys.gemini, model, modelMessages, image, providerModel) });
  }
  if (providerPrefix === "pgen" && keys.pollinations) {
    attempts.push({ name: "Pollinations", run: () => tryPollinationsGen(keys.pollinations, providerModel, modelMessages, image) });
  }
  attempts.push({ name: "Pollinations Free", run: () => tryPollinationsFree(model, modelMessages, image || "") });
  attempts.push({ name: "LLM7", run: () => tryLlm7(keys.llm7, model, modelMessages, image || "") });
  if (env && env.AI && typeof env.AI.run === "function") {
    attempts.push({ name: "Cloudflare Workers AI", run: () => tryWorkersAi(env, model, modelMessages, image) });
  }
  if (keys.gemini) {
    attempts.push({ name: "Google Gemini", run: () => tryGemini(env, keys.gemini, model, modelMessages, image) });
  }
  if (keys.hf) {
    attempts.push({ name: "Hugging Face", run: () => tryHuggingFace(env, keys.hf, model, modelMessages, image) });
  }
  if (keys.pollinations) {
    attempts.push({ name: "Pollinations", run: () => tryPollinationsKey(env, keys.pollinations, model, modelMessages, image) });
  }
  if (!image) {
    attempts.push({ name: "Kilo Gateway", run: () => tryKiloGateway(model, modelMessages, "") });
  }

  let lastError = null;
  let freebuffLimit = null;
  const attemptErrors = [];
  for (const attempt of attempts) {
    try {
      const result = await attempt.run();
      const usage = await finishUsage();
      if (cacheKey) {
        await kvPut(env, cacheKey, JSON.stringify({ text: result.text, provider: result.provider, providerModel: result.model || null }), { expirationTtl: AI_CACHE_TTL_SECONDS });
      }
      addActivity("ai", `${auth.email} used ${model.name || model.id}`, auth.email, { model: model.id, tier, provider: result.provider });
      return json({
        ok: true,
        type: "text",
        text: result.text,
        model: model.id,
        modelName: model.name || model.id,
        provider: result.provider,
        providerModel: result.model || null,
        usage,
        tier,
        tierLabel: tierDefinition(tier).label
      });
    } catch (err) {
      lastError = err;
      if (err && err.code === "FREEBUFF_RATE_LIMIT") {
        const retryAfter = Number(err.retryAfter);
        freebuffLimit = { retryAfter: Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 15 };
      }
      attemptErrors.push(`${attempt.name}: ${String(err && (err.message || err) || "failed").slice(0, 180)}`);
      // Try the next free provider or bound key.
    }
  }

  if (freebuffLimit) {
    const retryAfter = freebuffLimit.retryAfter;
    console.warn("AI providers exhausted after a Freebuff rate limit", attempts.map(a => a.name).join(", "), lastError && lastError.message);
    return json({
      ok: false, code: "AI_UNAVAILABLE",
      error: `Freebuff is at its request limit. Every other free AI provider is busy or rate-limited right now. Try again in about ${retryAfter} seconds.`,
      retryAfter,
      usage: await usageSnapshot(env, auth.email, tier, "ai"),
      attempts: attempts.map(a => a.name),
      attemptErrors
    }, 503);
  }

  const hint = image
    ? "Every free AI provider is busy or rate-limited right now. Try again in a moment, or add a free Google AI Studio key (best for screenshots) or a free Hugging Face token in Settings."
    : "Every free AI provider is busy or rate-limited right now. Try again in a moment, or add a free Google AI Studio key or a free Hugging Face token in Settings for a second lane.";
  console.warn("AI providers exhausted", attempts.map(a => a.name).join(", "), lastError && lastError.message);
  return json({
    ok: false, code: "AI_UNAVAILABLE",
    error: hint,
    retryAfter: 15,
    usage: await usageSnapshot(env, auth.email, tier, "ai"),
    attempts: attempts.map(a => a.name),
    attemptErrors
  }, 503);
}


/* ---------- Daily feed, routing, and Worker entry points ---------- */

async function handleDailyFeed(request, env, ctx) {
  const feedUrl = new URL("/api/daily-feed", request.url);
  feedUrl.searchParams.set("v", VERSION);
  const cache = (typeof caches !== "undefined" && caches.default) ? caches.default : null;
  const cacheKey = new Request(feedUrl.toString(), { method: "GET" });
  if (request.method === "GET" && cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const headers = new Headers(cached.headers);
        headers.set("X-Portal-Cache", "HIT");
        return new Response(cached.body, { status: cached.status, headers });
      }
    } catch {}
  }
  const health = await getHealthSnapshot(env);
  const payload = {
    ...catalog,
    health: health || null,
    servedAt: Date.now(),
    workerVersion: VERSION
  };
  const headers = baseHeaders({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=300",
    "X-Portal-Cache": "MISS"
  });
  const response = new Response(JSON.stringify(payload), { status: 200, headers });
  if (cache && ctx && typeof ctx.waitUntil === "function" && request.method === "GET") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }
  return response;
}

function methodNotAllowed(allow) {
  return json({ ok: false, error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }, 405, { Allow: allow });
}

/* ---------- Built-in static frontend (served from the Worker origin) ---------- */

async function serveNexusAsset(pathname, headOnly = false) {
  const meta = STATIC_FILES[pathname];
  if (!meta) return textResponse("Not found.", 404, "text/plain; charset=utf-8");
  const rawUrl = `https://raw.githubusercontent.com/${NEXUS_REPO}/${NEXUS_BRANCH}/${meta.file}?v=${encodeURIComponent(VERSION)}`;
  let upstream;
  try {
    upstream = await fetchWithTimeout(rawUrl, {
      method: "GET",
      cache: "no-store",
      headers: { "User-Agent": "NexusWorker/" + VERSION, "Accept": "*/*" }
    }, 9000);
  } catch (err) {
    return textResponse("Nexus is temporarily unavailable. Try again in a moment.", 502, "text/plain; charset=utf-8");
  }
  if (!upstream.ok) {
    return textResponse(upstream.status === 404 ? "Nexus file not found." : "Nexus is temporarily unavailable.", upstream.status === 404 ? 404 : 502, "text/plain; charset=utf-8");
  }
  // The page and its scripts come from GitHub main on every request, so let a reload
  // pick up a fresh push at once instead of waiting out a browser cache.
  const cacheControl = meta.file === "icons/icon.svg" || meta.file === "manifest.webmanifest"
    ? "public, max-age=300"
    : "no-cache";
  const headers = baseHeaders({
    "Content-Type": meta.type,
    "Cache-Control": cacheControl
  });
  if (headOnly) return new Response(null, { status: 200, headers });
  return new Response(upstream.body, { status: 200, headers });
}

async function routeRequest(request, env, ctx) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: baseHeaders({ "Access-Control-Max-Age": "86400" }) });
  }
  const pathname = url.pathname.replace(/\/+$/, "") || "/";

  if (STATIC_FILES[pathname]) {
    if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed("GET, HEAD, OPTIONS");
    return serveNexusAsset(pathname, request.method === "HEAD");
  }

  if (pathname === "/cloak") {
    if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") return methodNotAllowed("GET, HEAD, OPTIONS");
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: baseHeaders() });
    const headers = baseHeaders({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    return new Response(request.method === "HEAD" ? null : cloakShellPage(), { status: 200, headers });
  }

  if (pathname === "/api") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return json({
      ok: true,
      name: "Nexus Worker",
      version: VERSION,
      frontend: "/",
      documentation: "The Nexus frontend is served from this Worker at /. Set its Worker API Base URL in Settings if you host the frontend elsewhere.",
      endpoints: [
        "GET /api/health", "GET /api/daily-feed", "POST /api/auth/guest-check", "POST /api/auth/guest-session", "POST /api/auth/login", "GET /api/auth/me",
        "POST /api/auth/logout", "POST /api/heartbeat", "GET /api/healthcheck", "POST /api/call",
        "GET /api/youtube/search?q=", "GET /api/tiktok/resolve?url=", "GET /api/roblox/games?q=&sort=&token=", "GET /api/music/search?q=", "GET /api/music/tracks?id=", "GET|HEAD /api/music/stream?src=&pt=", "POST /api/ai/chat", "GET /api/ai/models", "GET /cloak",
        "GET /api/sounds/search?q=", "GET /api/movies/featured", "GET /api/movies/home?genre=", "GET /api/movies/find?q=", "GET /api/movies/search?q=&collection=&page=", "GET /api/movies/play?id=&archiveId=&title=&year=",
        "GET /api/search?q=&lucky=", "GET|HEAD|POST /api/proxy?url=&pt=", "GET /api/admin/overview", "POST /api/admin/action",
        "POST /api/admin/codes", "POST /api/admin/guest-mode", "POST /api/admin/refresh"
      ]
    });
  }

  if (pathname === "/api/health") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return json({
      ok: true,
      service: "portal-hub-worker",
      version: VERSION,
      now: Date.now(),
      kv: Boolean(kv(env)),
      aiBinding: Boolean(env && env.AI && typeof env.AI.run === "function"),
      setupMode: isSetupMode(env),
      catalogVersion: catalog.version || "unknown"
    });
  }

  if (pathname === "/api/daily-feed") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleDailyFeed(request, env, ctx);
  }

  if (pathname === "/api/auth/guest-check") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleGuestCheck(request, env);
  }
  if (pathname === "/api/auth/guest-session") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleGuestSession(request, env);
  }
  if (pathname === "/api/auth/login") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleLogin(request, env);
  }
  if (pathname === "/api/auth/me") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMe(request, env);
  }
  if (pathname === "/api/auth/logout") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleLogout(request, env);
  }
  if (pathname === "/api/heartbeat") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleHeartbeat(request, env);
  }
  if (pathname === "/api/call") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleCall(request, env);
  }
  if (pathname === "/api/healthcheck") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleHealthcheck(request, env);
  }
  if (pathname === "/api/music/search") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMusicSearch(request, env);
  }
  if (pathname === "/api/music/tracks") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMusicTracks(request, env);
  }
  if (pathname === "/api/music/stream") {
    if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed("GET, HEAD, OPTIONS");
    return handleMusicStream(request, env, url);
  }
  if (pathname === "/api/sounds/search") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleSoundSearch(request, env, url);
  }
  if (pathname === "/api/movies/featured") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMovieFeatured(request, env);
  }
  if (pathname === "/api/movies/home") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMovieHome(request, env, url);
  }
  if (pathname === "/api/movies/find") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMovieFind(request, env, url);
  }
  if (pathname === "/api/movies/popular") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMovieHome(request, env, url);
  }
  if (pathname === "/api/movies/search") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMovieSearch(request, env, url);
  }
  if (pathname === "/api/movies/play") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleMoviePlay(request, env, url);
  }
  if (pathname === "/api/youtube/search") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleYouTubeSearch(request, env);
  }
  if (pathname === "/api/tiktok/resolve") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleTikTokResolve(request, env);
  }
  if (pathname === "/api/roblox/games") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleRobloxGames(request, env, url);
  }
  if (pathname === "/api/ai/chat") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleAiChat(request, env, ctx);
  }
  if (pathname === "/api/ai/models") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleAiModels(request, env);
  }
  if (pathname === "/api/search") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleSearch(request, env, url);
  }
  if (pathname === "/api/proxy") {
    return handleProxy(request, env, ctx, url);
  }
  if (pathname === "/api/admin/overview") {
    if (request.method !== "GET") return methodNotAllowed("GET, OPTIONS");
    return handleAdminOverview(request, env);
  }
  if (pathname === "/api/admin/action") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleAdminAction(request, env, ctx);
  }
  if (pathname === "/api/admin/codes") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleAdminCodes(request, env);
  }
  if (pathname === "/api/admin/guest-mode") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleAdminGuestMode(request, env, ctx);
  }
  if (pathname === "/api/admin/refresh") {
    if (request.method !== "POST") return methodNotAllowed("POST, OPTIONS");
    return handleAdminRefresh(request, env, ctx);
  }

  if (pathname.startsWith("/api/")) {
    return errorJson("API endpoint not found.", 404, "NOT_FOUND");
  }
  return textResponse("Nexus Worker is running. Open / for the Nexus frontend.", 200, "text/plain; charset=utf-8");
}

export default {
  async fetch(request, env, ctx) {
    const started = performance.now();
    const requestUrl = new URL(request.url);
    let response;
    try {
      response = await routeRequest(request, env, ctx);
    } catch (err) {
      console.error("Unhandled Worker error", err && err.message);
      response = errorJson("The Worker hit an unexpected error. Try again in a moment.", 500, "WORKER_ERROR");
    }
    const elapsed = Math.round((performance.now() - started) * 100) / 100;
    try { recordMetric(requestUrl.pathname, elapsed, response.status); } catch {}
    try {
      const headers = new Headers(response.headers);
      headers.set("X-Portal-Elapsed-Ms", String(elapsed));
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch {
      return response;
    }
  },

  async scheduled(controller, env, ctx) {
    const task = runHealthChecks(env)
      .then(snapshot => {
        addActivity("cron", `Daily health check completed — ${snapshot.results.filter(r => r.ok).length}/${snapshot.results.length} sources online`, null, {});
      })
      .catch(err => console.warn("Scheduled health check failed", err && err.message));
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(task);
    else await task;
  }
};
