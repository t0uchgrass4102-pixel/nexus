# Nexus

Nexus is a free-tier Cloudflare portal: a static frontend (served by the Worker itself, or optionally from Cloudflare Pages) plus one lightweight Cloudflare Worker backend. It includes tiered email + access-code sign-in, Admin Dev Tools, daily health checks, a desktop-style shell with tabs, pinned shortcuts, a classroom home page, dark theme and compact layout, web proxies with a clean browser mode, per-site cookie jar and an Internet Cloak Hub + Library (bookmarks, searchable history, private mode, backup/restore), YouTube/TikTok viewers with download tools, a full-song Music player with live radio and official music service links, Device Simulations (nine devices: Chromebook, Windows 11, MacBook, iPad, Android, iPhone, Linux Desktop, Steam Deck, Nintendo Switch), a Notes & Planner and study focus timer, a Game Library (1,035-game Local tab, Cloud tab with 53 curated online games, 14 Instant Play games, 20+ portals) with account-synced favorites and saves, an Emulator directory, a Roblox hub, a legal Movies shelf that plays Internet Archive films inside Nexus plus official links, Multi-AI with 180+ free models and free image generation, a soundboard, a local quiz/flashcard trainer, PS5 Port, and a customizable Website Cloak + panic key.

## Files

- `index.html` — app shell, login gate, icon sprite
- `styles.css` — responsive white/gray SaaS design
- `app.js` — all client logic
- `catalog.json` — daily catalog (games, portals, movies, social, sounds, quiz sets, AI models, mirrors, proxies, changelog)
- `worker.js` — Cloudflare Worker ES module (auth, HMAC codes, AI routing, proxy, YouTube/TikTok helpers, admin, health cron)
- `wrangler.toml` — Worker deploy config and cron
- Security headers (CSP, HSTS, Permissions-Policy, nosniff, Referrer-Policy) come from the Worker; `index.html` carries the same CSP as a meta tag and `_headers` declares the same CSP + HSTS for static hosts (Cloudflare Pages / Netlify style)

The code is also readable straight from the live Worker: `https://nexus-api.t0uchgrass-4102.workers.dev/worker.js`, `/README.md`, `/app.js`, `/styles.css`, `/index.html`, and `/catalog.json`. The GitHub repository is `https://github.com/t0uchgrass4102-pixel/nexus` (branch `main`).

**Official live link:** `https://nexus-z5gt.freemilk.app` — the same files in this folder, served as a plain static site by FreeMilk (published from the FreeMilk app). It serves `index.html`, `app.js`, `styles.css`, `catalog.json`, `worker.js` and `README.md` only; `/api/*` runs on the Worker, and `index.html`'s `<meta name="portal-api-base">` points the app at `https://nexus-api.t0uchgrass-4102.workers.dev` (no trailing slash). A Worker URL saved in Settings (`portal.apiBase.v2`) still wins. The Worker's own address keeps serving the same frontend from GitHub `main`, so a push is enough for frontend changes — see **How updates go live** below.

### How updates go live (automatic)

- **Frontend and catalog (`app.js`, `styles.css`, `arcade.js`, `catalog.json`):** push to `main`, reload — live. No Publish and no redeploy needed. The Worker serves these files from GitHub `main` on every request, and the published `index.html` loads them from the Worker (`https://nexus-api.t0uchgrass-4102.workers.dev/app.js?v=…`). Only a change to `index.html` itself needs another FreeMilk **Publish**, because the FreeMilk link serves the published copy of `index.html`.
- **Worker code (`worker.js`, `wrangler.toml`, bundled `catalog.json`):** `.github/workflows/deploy-worker.yml` runs `npx wrangler@4 deploy` on every push to `main` (and by hand from **Actions → Deploy Nexus Worker → Run workflow**). Add two repository secrets once at GitHub → Settings → Secrets and variables → Actions:
  - `CLOUDFLARE_API_TOKEN` — Cloudflare Dashboard → My Profile → API Tokens → Create Token → use the **Edit Cloudflare Workers** template → Create.
  - `CLOUDFLARE_ACCOUNT_ID` — Cloudflare Dashboard → Workers & Pages → **Account ID** in the right sidebar.
  Until both secrets exist the workflow skips quietly (so pushes don't fail) and the Worker stays on its old deploy.
- **Manual deploy:** `npx wrangler deploy` in this folder.

## 1. Free Cloudflare servers (about 2 minutes)

Everything runs on Cloudflare's free tiers: Pages (static hosting), Workers (100k requests/day), Workers KV (optional free namespace), Workers AI (optional free daily allocation), and Cron Triggers (free).

1. Install Wrangler or use `npx`:
   ```bash
   npx wrangler login
   ```
2. Open `wrangler.toml` and change:
   ```toml
   ADMIN_EMAILS = "mymythosss@gmail.com, rb386401@princetonisd.net, sj320624@princetonisd.net, t0uchgrass.4102@gmail.com"
   ADMIN_DEV_CODE = "optional-hmac-fallback"
   ```
   The emails listed in `ADMIN_EMAILS` are the Dev emails. They skip the access code at sign-in and open Dev Tools. t0uchgrass.4102@gmail.com and sj320624@princetonisd.net are the Owners (every Dev Tool: codes, whitelist/blacklist, developer emails, broadcasts); the other Dev emails are Admins with limited, read-only Dev Tools. There are only Standard and Owner accounts: Standard unlocks AI models over time (half at the start, 2 more each day they sign in and 1 more for every 10 AI messages) and becomes Super Standard when every model is unlocked; Owners have every model.
3. Set a signing secret (recommended):
   ```bash
   npx wrangler secret put TOKEN_SECRET
   ```
   If you skip this, the Worker derives a fallback secret from `ADMIN_DEV_CODE`; it works, but a dedicated secret is better.
4. Deploy the Worker from this folder:
   ```bash
   npx wrangler deploy
   ```
   Copy the printed URL, for example `https://nexus-api.yourname.workers.dev`.
5. Deploy the static frontend to Cloudflare Pages:
   ```bash
   npx wrangler pages deploy . --project-name nexus
   ```
   Or use Dashboard → Workers & Pages → Create → Pages → Connect to Git, with build command empty and output directory `/`.
   Your free frontend URL will be `https://<project-name>.pages.dev` (for example `https://nexus.pages.dev` if that name is available).
6. Open the Pages URL (or the Worker URL directly — the Worker also serves the frontend at `/`), click **Connection settings** on the login gate, paste the Worker URL, and save. The Worker URL is also stored in this browser's `localStorage`; you can edit it later in Settings.

No paid servers, no D1, no R2, and no npm packages are required.

### Strongly recommended: bind the free `PORTAL_KV` namespace

Without KV, Guest Mode invites, blacklist/whitelist, tier overrides, broadcasts, single-use code tracking, usage counters, and presence fall back to the current Worker isolate's memory (works, but is not global or permanent — the same email can sign in on one request and be asked for a code on the next).

1. Cloudflare Dashboard → **Storage & Databases → KV → Create namespace**, name it `nexus-portal-kv`.
2. Uncomment and fill the binding in `wrangler.toml`:
   ```toml
   [[kv_namespaces]]
   binding = "PORTAL_KV"
   id = "paste-the-namespace-id"
   ```
3. Redeploy: `npx wrangler deploy`.

KV free tier is enough for this app. Presence heartbeat writes are throttled to at most once per user every 5 minutes, and health snapshots are written once per health check, so ordinary use stays well inside the free daily write allowance.

The deployed Nexus Worker has `PORTAL_KV` bound to the free `nexus-portal-kv` namespace, so Guest Mode invites, blacklist/whitelist, overrides, broadcasts, and single-use codes are shared and persistent. When `PORTAL_KV` is bound, KV is the source of truth for those lists — in-memory values are only used when no KV is bound.

### Optional: free Workers AI

The deployed Nexus Worker already has the free `AI` binding. It uses current Workers AI models (`@cf/openai/gpt-oss-20b` for fast/coding fallback, `@cf/openai/gpt-oss-120b` for homework/reasoning, and `@cf/meta/llama-4-scout-17b-16e-instruct` for screenshots). To add it to a new deployment, uncomment this in `wrangler.toml` and redeploy:

```toml
[ai]
binding = "AI"
```

No paid AI key is needed; the free Workers AI allocation is the first provider, and Pollinations/LLM7 remain free fallbacks when available.

## 2. First sign-in

The Dev emails are already configured in `wrangler.toml`:

- `mymythosss@gmail.com`
- `rb386401@princetonisd.net`
- `sj320624@princetonisd.net`
- `t0uchgrass.4102@gmail.com`

Enter any Dev email and **leave the access code blank**. Dev emails skip the code, unlock the Dev unlock animation, and are the only people who see Admin / Dev Tools. Gmail dots, `+suffix` addressing, and `googlemail.com` are treated as the same Dev email, so `t0uchgrass4102@gmail.com` and `t0uchgrass.4102+chromebook@gmail.com` both work. The gate shows **“Dev email detected — no access code needed”** when it recognizes one.

**Guest access:** a Dev adds a friend's email in **Dev Tools → Guest Mode** (or **Live Users → click the email → Add to Guest Mode**). From then on that person can just enter their email on the sign-in screen and leave the access code blank to come in as a Guest with no code. Guests get everything except Dev Tools — unlimited AI, proxy pages, and launches, with no time limit (stays active until a Dev removes Guest Mode or blacklists them) — and see a blue-cyan **Guest Access** welcome animation on sign-in. A Guest is its own access level, not a B, C, or F code. **Any other email needs a B, C, or F code.**

If the Worker is unreachable (or you have not deployed it yet), click **Open local preview** on the gate: it opens an F-Tier demo using `catalog.json` with unlimited launches and proxy pages, and AI once a Worker is connected.

## 3. Tiers

| Tier | Access |
| --- | --- |
| Dev emails | The Dev emails only; they skip the access code. Owners get every Dev Tool (codes, tiers, whitelist/blacklist, Guest Mode, broadcasts, developer emails, lockdown and refresh); Admins get limited Dev Tools (view overview, users, activity, diagnostics and the developer list). No other tier gets Dev Tools. |
| Guest | Added in Guest Mode by a Dev — email only, no access code. Everything except Dev Tools, unlimited, no time limit (stays active until Guest Mode is removed or blacklisted), and a Guest welcome animation on sign-in. Not a B, C, or F code. |
| B-Tier | Everything unlimited, with no time limit: B codes never expire and the signed-in session stays active until an admin blacklists or stops that user. No Dev Tools. |
| C-Tier | Everything unlimited, but only for today: C codes and sessions both end tonight at midnight (the admin's time zone). A new code is needed the next day. No Dev Tools. |
| F-Tier Preview | Unlimited preview code with the expiry you choose in the generator. No Dev Tools. |

Every tier is unlimited for AI, proxy pages, and launches — no daily caps. Limits still live in `catalog.json` under `tiers` (set to `null` for unlimited). C-Tier's midnight uses the time zone sent by the Dev Tools code generator; if a C override signs in without a day-limited code, the Worker falls back to `PORTAL_TIMEZONE` (default `America/Chicago`).

### Generating access codes

Sign in with a Dev email (leave the code blank) → **Dev Tools** → **Make a code**. Tap **B — Until I stop them**, **C — Today only**, or **F — Preview**, then tap **Make code**. The code is copied automatically and shown in a large tap-to-copy card. New codes are 8 easy characters like `ABCD-EFGH` (no `PH1…` string); send the code to the person, who enters their email and the code in the access code box on the sign-in screen and continues — spaces, dashes, and lowercase are fine. Extra options (how many codes, single-use, preview length) are under **More options**. Codes are stored in `PORTAL_KV` so every request accepts them; old HMAC `PH1…` codes still work, and single-use codes can be redeemed once. Without `PORTAL_KV`, generated codes fall back to HMAC-signed strings and single-use tracking is per isolate.

## 4. Admin Dev Tools

Only the four Dev emails configured in `ADMIN_EMAILS` see **Dev Tools** in the sidebar. Nobody else sees or can use it, and B/C/F tier overrides never grant Dev Tools. It includes:

- **Guest Mode**: type a friend's email and tap **Enter Guest Mode**. It adds that email to Guest Mode — from then on they sign in on their own device with just that email and no code — and switches this browser into a preview of their Guest view (even for a Dev email or one with a B, C, or F override). Your Dev session is parked so **Return to Dev** in the bar at the top switches straight back (and it returns automatically if the Guest session is ended). Remove Guest Mode access from the user actions.
- live online/idle users and last active section
- click any email for one-click Blacklist / Unblacklist, Whitelist / Unwhitelist, Add / Remove Guest Mode access, set B/C/F override, clear override
- whitelist-only login mode
- global broadcast banner (delivered in heartbeat responses) with tone and expiry
- instant signed code generator
- Worker latency, top routes, health snapshot, KV status
- Network and Client Console inspectors
- **Force daily refresh** button
- 15-second overview polling while the tab is visible

Remove an email from Guest Mode and that person's Guest session ends on their next heartbeat (within about 30 seconds). No page reload is needed.

## 5. Multi-AI + screenshots

No keys are needed to start. Requests go through `worker.js` with automatic failover (free providers first):

1. Your selected model, if the request names one (`freebuff:…`, `wa:…`, `llm7:…`, `gemini:…`, `pgen:…`, `blockrun:…`, `freeai:…`, `vlmrun:…`, `kilo:…`, `flm:…`, `jarvis:…`, `aihorde:…`)
2. Free Pollinations endpoint
3. Free LLM7 endpoint
4. Bound Workers AI (if enabled)
5. Free BlockRun and Free.ai endpoints (text only — no vision)
6. Optional user key: Google AI Studio / Gemini (best free vision)
7. Optional user key: Hugging Face
8. Optional user key: Pollinations
9. Free Kilo Gateway endpoint (text only — no vision)
10. Free VLM Run Gateway endpoint (text only — no vision)
11. Free FLM endpoint (text only — no vision)
12. Free JarvisClaw endpoint (text only — no vision)
13. Free AI Horde endpoint (text only — no vision)

Timeouts are short so a slow provider gets out of the way quickly: Workers AI 15 s, Gemini 12 s, Hugging Face 12 s, Pollinations 12 s, Pollinations Free 10 s, LLM7 10 s, a selected LLM7 model 12 s, a selected Pollinations model 12 s, BlockRun 18 s, Free.ai 18 s, VLM Run 18 s, Kilo Gateway 20 s, FLM 20 s, JarvisClaw 20 s, and AI Horde 30 s.

Optional keys are entered in **Settings → Optional AI keys** and stay in this browser's `localStorage`. They are sent to your Worker in `X-Portal-*` headers and then to the provider; they are not committed to the repo. For reliable **Vision & Screenshot Pro** use, add a free Google AI Studio key. Free no-login providers are rate-limited and can be busy; the app shows a clear error instead of hanging.

**Kilo Gateway (free, no key):** Kilo Gateway (`https://ai-gateway.kilo.ai/api/v1/chat/completions`, no auth header) is a full server in the model picker with the 15 free models its catalogue marks `isFree: true`: Auto Free (`kilo-auto/free`), Upstage Solar Mini 4.5, Prime Intellect INTELLECT-4, Recursive Flint Latest and Flint 1.1, ScaleDown Toolcall, Liquid LFM3 1.7B, Particle-1, NVIDIA Nemotron 3.5 Super VL / Nemotron 3.5 Lightning / Nemotron 3 Ultra 550B / Nemotron 3 Nano Omni, the OpenRouter Free router, Reflection Beam 1.0 Contributor and Glyph Cluster. It is text only here (screenshots still use Workers AI or optional keys), and anonymous use is limited to about 200 requests per hour per IP, so it is also tried late in the failover chain (default fallback model `nvidia/nemotron-3.5-lightning:free`).

**FLM Free (free, no key):** FLM (`https://flm.stonech.at/v1/chat/completions`, no auth header, model `auto` — it picks the model itself and ignores any other name) is a keyless OpenAI-compatible chat API with per-IP limits: 60 requests a minute, 20,000 requests a day and 10M tokens a day, resetting at 00:00 UTC. Its picker entry is `flm:auto` and it is tried late in the failover chain.

**JarvisClaw (free, no key):** JarvisClaw (`https://api.jarvisclaw.ai/v1/chat/completions`) has a keyless free tier reached with model `auto/free` and **no Authorization header** (the service rejects placeholder keys with 401). It routes each request to an open-weight model in a shared free pool and rate-limits by IP per minute. Its picker entry is `jarvis:auto/free`, it is text only here, and it sits near the end of the failover chain.

**AI Horde (free, no signup):** AI Horde (`https://oai.aihorde.net/v1/chat/completions`, header `apikey: 0000000000` — its public anonymous sentinel, not a secret) is a volunteer-powered crowdsourced fleet with an OpenAI-compatible endpoint. The picker lists five selectable models — `aihorde:koboldcpp/Qwen4-35B-A3B`, `koboldcpp/RPBizkit-Gemma4-v2-26B-A4B`, `koboldcpp/Llama-3.2-3B-Instruct`, `koboldcpp/Qwen3-8B` and `koboldcpp/gemma-4-E4B-it`. Anonymous requests wait in the volunteer queue, so answers can be slower than other servers (30 s timeout); it is the last text fallback in the failover chain. AI Horde refuses `max_tokens` below 16, so Nexus always sends at least 700.

**BlockRun, Free.ai and VLM Run (free, no key):** three more no-account servers are in the model picker and in the failover chain. **BlockRun** (`https://blockrun.ai/api/v1/chat/completions`, no auth header) lists nine free open-weight models (`billing_mode: "free"`): Nemotron 3.5 Lightning, Nemotron 3 Nano Omni, Nemotron 3 Super 120B, Nemotron 3 Ultra 550B, Nemotron 3.5 Bolt, MiniMax M3.1 Flash, Laguna XS 2.1, Step 5 Preview and Inkling 2 Small; anonymous use is about 10 requests/min and 100/hour per IP. **Free.ai** (`https://api.free.ai/v1/chat/completions`, model `mistral`, no auth header) answers anonymously from an anonymous daily token pool and replies with a self-hosted Qwen 3 30B. **VLM Run Gateway** (`https://gateway.vlm.run/openai/chat/completions`, model `qwen/qwen3.5-0.8b`, no Authorization header) is a vision-first gateway whose anonymous free tier is 10 requests/min, 30/hour and 100/day per IP; it is tried late in the chain so its small allowance is not spent first. All three are text only here (screenshots still use Workers AI or optional keys).

**Freebuff (free, request-limited):** add a token from a free [freebuff.com](https://freebuff.com) account in **Settings → Optional AI keys → Freebuff token**. It is saved in this browser only and sent as `X-Portal-Freebuff`. The model picker lists Freebuff's free models from CodebuffAI/codebuff's `free-agents.ts` (source **Freebuff**, free, `needsKey: "freebuff"`): DeepSeek V4 Flash / Pro / Fast, MiMo V2.5 / V2.6 Pro, MiniMax M3, GPT-5.6 Luna / Luna ES, GPT-6 Luna, GPT-6.1 Sol / Terra, Gemini 4 Argon / 3.8 Flash, GLM 5.2 / 5.3 Flash, Kimi K3 Eco, Muse Spark 1.2 / 1.3, Ox Alpha, Solar Pro 4 / Mini 4, and Space Bunny Alpha. Requests for those models go to `https://codebuff.com/api/v1/chat/completions` with the Bearer token and the model's agent (`base3-free-…`). Freebuff has a per-token request limit: if it answers 429, Nexus falls back to Workers AI, Pollinations and LLM7; when every provider is limited, the error says **“Freebuff is at its request limit”** with the `Retry-After` time.

**200+ free models, 0 credits:** the model picker is filled from `GET /api/ai/models`, which lists the built-in Nexus models, 27 Cloudflare Workers AI models (free with the `AI` binding — no key, no credits), 6 free LLM7 models (no key), 9 BlockRun free models (no key), 1 Free.ai anonymous model (no key), 1 VLM Run anonymous model (no key), 15 Kilo Gateway free models (no key), 1 FLM Free model (no key), 1 JarvisClaw free model (no key), 5 AI Horde volunteer models (anonymous, no signup), 140+ free Pollinations models (free Pollinations key, `paid_only:false` models only — 0 pollen), 5 Gemini free-tier models (free Google AI Studio key), and 22 Freebuff free models (Freebuff token). Requests are routed to the chosen model first (`wa:…`, `llm7:…`, `pgen:…`, `gemini:…`, `freebuff:…`, `blockrun:…`, `freeai:…`, `vlmrun:…`, `kilo:…`, `flm:…`, `jarvis:…`, `aihorde:…`), and if that model is busy or needs a key you have not added, the built-in free chain answers instead, so the Hub always works.

**Image generation (fixed, free):** the Image Generator no longer does a rate-limit check before making an image. The Worker asks Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`, then `flux-2-klein-4b`) first and falls back to Pollinations Classic. Images come back as instant `data:` pictures with no key and no credits; if Pollinations is cooling down the error says how many seconds remain and **Try again** retries.

**Answer cache and clear errors:** text answers to the same question (same model and full message list, no image) are stored in KV (`PORTAL_KV`) under an `aicache:` key (SHA-256 of the model and messages) for 15 minutes (`AI_CACHE_TTL_SECONDS = 15 * 60`). A cache hit returns the normal text answer JSON with `cached: true`, does not increase the daily AI usage, and still answers after the daily limit is reached. Image generation and requests with an attached image skip the cache. When every free provider is busy or rate-limited, the error says so clearly with `retryAfter: 15`, and lists which providers were tried (`attempts`, `attemptErrors`).

### Home page

- Home puts the **proxy box** and the **AI chat** first: paste a public web address to open it through the Nexus proxy, or ask the free AI (it opens Multi-AI with your question), with a few suggested prompts.
- Every other Nexus tool is one tap away in the small **More tools** grid, and the trust page is linked below it.

Screen tools:

- **Share Screen**: `getDisplayMedia` live preview inside the AI panel, with **Capture & Send** (canvas frame capture)
- **Snap Tab**: one-click getDisplayMedia → frame → Multi-AI, available in the AI composer and the YouTube/TikTok/Browser toolbars
- attach images with the paperclip, drag-and-drop, or `Ctrl+V` / `Cmd+V`
- images are resized to max 1400px and kept under the Worker's 5 MB JSON limit

## 6. Dedicated YouTube and TikTok layers

### YouTube

- Search or paste any youtube.com / youtu.be / Shorts / live link.
- Embed uses `https://www.youtube-nocookie.com/embed/{id}` with `referrerpolicy="strict-origin-when-cross-origin"` and an `origin` parameter when available, preventing Error 153.
- Search tries YouTube HTML, Piped APIs, and Invidious API instances in parallel; the fastest working source wins.
- Playback modes: **Embed / Proxy / Mirror / about:blank**.
- Mirror mode cycles public Piped/Invidious frontends from `catalog.json`.

### TikTok

- Tapping **TikTok** in Social & Media opens normal `https://www.tiktok.com/` automatically inside the in-built web proxy — no link to type.
- The proxied page is a full-height scrollable frame: scroll the feed, type a username (for example `mrbeast`) and press **Search accounts** to open that profile directly, use **Videos** for keyword video search, or paste a direct link / `@profile` if you want.
- TikTok's own search page may ask you to log in when you search by display name; typing the username avoids that and opens the public profile.
- Wide screens such as a Chromebook use TikTok's desktop layout; phones use the mobile layout.
- **Embed**: official TikTok player iframe for direct video links.
- **Proxy**: Worker strips `X-Frame-Options`, `Frame-Options`, CSP and related headers, rewrites relative HTML/CSS paths, forwards realistic mobile/desktop User-Agent and Referer headers plus the page's own request headers, and injects a same-origin fetch/XHR/open hook. TikTok cookies (`ttwid`, `msToken`, and the rest) are kept in `PORTAL_KV` and sent back to TikTok so TikTok pages get farther inside Nexus (TikTok may still show “Page not available” for its logged-out home feed from some networks).
- **Mirror**: Worker resolves public mirror metadata (TikTok oEmbed and the resolver APIs in `catalog.json` `tiktok.apiBases`, starting with `tiktok.apiBase` = TikWM; each has a 4500 ms timeout and they run in parallel). Media URLs must be https and not a tiktok.com page, and the first valid play or HD URL wins. If no resolver returns media, the page says so and offers **Try Embed** and **Open in Proxy**. Results are cached in memory for about 2 minutes (not in KV). Resolver failures are logged in the console without tokens.
- **about:blank**: opens the TikTok viewer in the cloaked about:blank wrapper tab.
- Public mirror sites are listed in `catalog.json` and health-checked daily; offline ones sink to the bottom.
- **Login walls**: if a proxied search or profile shows “Log in” or “Sign up” instead of an error, Nexus shows a note that TikTok wants a login for some search pages and suggests typing the exact `@username`; it does not call that a glitch or auto-reload it.
- **Sign in and Sign up**: the TikTok viewer has **Sign in** (opens `tiktok.com/login` in Proxy mode) and **Sign up** (opens `tiktok.com/signup` in Proxy mode) buttons, plus the same actions in the sign-in note, so people without a TikTok account can create one with a phone number or email right inside Nexus. Both use the mobile page on phones and the desktop page on wide screens; the proxy's click hook sends Continue with Apple / Google / Facebook to the phone / email form because popups are blocked on proxied pages.
- **Glitch recovery**: if the proxied TikTok page shows “Page not available” or another error, Nexus reloads it once automatically, then shows **Reload TikTok / Embedded player / Mirror player** buttons instead of a blank screen.

### Backup services (relay, YouTube and TikTok sources)

- **Backup Relay**: the public CORS fallback node is `https://proxy.cors.dev/?url=` (subtitle “Public CORS fallback (cors.dev)”) instead of allorigins, which returned 500s and timeouts. Its health check probes `https://proxy.cors.dev/?url=https%3A%2F%2Fexample.com%2F`.
- **YouTube search**: `youtube.searchApis.invidious` uses `https://invidious.materialio.us` (search only — its watch page returns 500), and `youtube.searchApis.piped` tries `https://pipedapi.ducks.party` first, then `https://api.piped.private.coffee`.
- **YouTube mirrors**, in order: Piped Video (`https://piped.video/watch?v=`), Piped Ducks Party (`https://piped.ducks.party/watch?v=`), Invidious Darkness (`https://invidious.darkness.services/watch?v=`), Piped Private Coffee (`https://piped.private.coffee/watch?v=`). The bot-check and dead entries (Invidious Choco, NerdVPN, Nadeko) were removed.
- **TikTok**: `tiktok.apiBase` stays TikWM (`https://www.tikwm.com/api/?url=`). The viewer mirrors are TikVideo (`https://tikvideo.app/`), SnapAny (`https://snapany.com/`) and SSSTik (`https://ssstik.io/`); TikWM and Urlebird are no longer listed as viewer mirrors.
- **Shorter timeouts**: health probes 4 s (`probeTarget` and `probeProxyNode`), TikTok oEmbed/TikWM 4 s, TikTok short-link redirects 6 s, YouTube search sources 5 s, and the app waits 18 s for YouTube search / TikTok resolve and 4 s for direct oEmbed.

### Calling (Nexus-to-Nexus)

- Open an email in **Dev Tools → Live Users** (or any user's actions dialog) and press **Call <email>**. Nexus asks for microphone access, then the other person sees a ringing bar with **Answer** and **Decline** and hears a ring tone.
- When they answer, a live voice call runs browser-to-browser with WebRTC and the Worker as the relay: `POST /api/call` with `{ action: "start" | "status" | "incoming" | "answer" | "end" }`. Calls are stored in `PORTAL_KV` (`call:<id>`, `call:in:<email>`), and the incoming call is also returned with every heartbeat so the bar shows on any Nexus page.
- The call bar has **Mute / Unmute** and **End**; calls go missed after about 55 seconds, or when the caller hangs up. It works on every tier, including Guest — nothing needs a paid key.

### Friends (Nexus-to-Nexus)

- **Sidebar → Friends** (`#/friends`) is for signed-in accounts (B, C, F, Admin, and Guest Mode emails with a real address). Guest mode sessions (the `@guest.local` Guest bar) show **“Sign in to add friends.”** with a Sign in button that returns to the gate.
- Friends are added by their **exact email only** — there is no user directory, no listing, and no partial-email search. Sending a request adds it to both people's **Requests** sections; the other person can **Accept** or **Decline**, and either can **Remove** an accepted friend. Each account can hold up to **100 friends**, and friend requests are rate-limited (10 per 10 minutes; other friend actions 40 per minute).
- **Presence** comes from the existing `/api/heartbeat` and `presence:<email>` KV entry: an accepted friend shows **Online** when they were seen in the last 90 seconds, otherwise **Last seen 5 min ago** style text (or Offline when never seen). Only accepted friends receive each other's presence; pending requests and invites never include it.
- Every friend row has **Call** (starts the existing call flow) and **Game** (creates a Tic-Tac-Toe arcade room and sends the friend a room invite, then opens the room on the Arcade Games page; if no room is created it shows a short **“Games coming soon”** note). Invites appear in the friend's Requests section with a **Join** button and expire after 15 minutes.
- Worker endpoints (all need a signed-in session): `GET /api/friends`, `POST /api/friends/request`, `POST /api/friends/accept`, `POST /api/friends/decline`, `POST /api/friends/remove`, `POST /api/friends/invite`. Data lives in `PORTAL_KV` under `friend:list:<email>`, `friend:in:<email>`, `friend:out:<email>`, `friend:inv:<email>`, and `friend:rl:<bucket>:<email>`. **Screenshots, Calls, Multi-AI Hub, Music, TikTok, Roblox, the proxy and Keyboard Shortcuts are unchanged.**

### Games, Instant Play and the Lobby

- **Instant Play (offline):** 8 local games written in plain JavaScript with no iframes, no network and no extra files — 2048, Snake, Breakout, Flappy Jet, Memory Match, Tic-Tac-Toe, Connect Four and Minesweeper. The local games count shown on the page is read from `catalog.json` `arcade` (8 entries). Tic-Tac-Toe and Connect Four also have online rooms.
- **Online Games page:** the 16 `games.items` entries are official publisher pages or open-source/authorized games (no pirated, ripped or unblocked mirrors), plus standalone PS5 Port which stays because psclaud.com answers. In 2.8.0 the FNAF link was moved off an unofficial mirror to Steel Wool Studios, the dead `1v1.lol` entry was removed, and verified games were added (Chess.com, Skribbl.io, Gartic Phone, Codenames, Minesweeper Online, Bloxd.io, MooMoo.io, Zombs Royale, Shell Shockers, Smash Karts, Nitrome). The Daily Featured pool holds 11 verified entries with a `category` on every entry. A search box and category chips (Action, Puzzle, 2-player, Retro, Sandbox, Other) filter the rendered cards without reloading. `portals.items` gained Coolmath Games, Armor Games and Kongregate.
- **Lobby (Messages → Lobby):** four fixed public rooms (General, Games, Study, Off-topic), one KV key per room (`lobby:room:<id>`) holding the last 60 messages, plain text 1–300 characters after trim with control characters stripped, masked bad words, and display names only — never emails (`Guest 1234` for guest sessions). Text is rendered with `esc()` only; there are no links, images, or voice. Posting is rate-limited to one message every 3 seconds and 20 per minute per user (`lobby:rl:<hashed email>`, 120 s TTL). Every message has a Report button; reports live in `lobby:reports`.
- **Lobby endpoints (sign-in required, guests included):** `GET /api/lobby/rooms`, `GET /api/lobby/messages?room=&since=`, `POST /api/lobby/messages`, `POST /api/lobby/report`; admin-only: `DELETE /api/lobby/messages`, `GET /api/lobby/reports`, `POST /api/lobby/reports/clear`. Dev Tools has a **Lobby** card listing reports with **Delete** (removes the message) and **Dismiss**. The page polls every 5 seconds only while the Lobby tab is open, visible, and on the Messages route, and stops when you leave or hide the tab. If `PORTAL_KV` is not bound, the Lobby shows a notice instead of failing.

### Reader, Read aloud and Page Tutor (3.0.0)

- **Reader** is a button in the Web Proxies toolbar and in every web tab bar. `GET /api/reader?url=&pt=` (signed proxy token, private hosts blocked, safe redirects, 20 s timeout, 1.5 MB cap, cached 5 minutes, no cookies stored) fetches the page through the proxy path and returns `{ ok, title, site, text, minutes, images }` with clean paragraphs and up to 6 absolute image URLs. Login walls, bot checks, non-HTML pages and oversized pages return clear error messages.
- The reader pane replaces the frame with A-/A+ text size, light/dark, Copy text, Open original and Retry. Read aloud uses the browser's built-in `speechSynthesis` with Play, Pause and Stop, and stops on route change, tab close or frame change.
- **Page Tutor** adds Summarize, Key points, Flashcards, Quiz me and Explain simply inside Reader. It sends at most 6,000 characters of the page text to the existing `/api/ai/chat` path only when a button is pressed, keeps the same tier and guest daily limits and limit messages, adds no keys, and renders answers in the normal AI message format.
- **Core status** on Home shows YouTube, TikTok, Roblox, AI, Proxy and Calls as Working, Limited or Down from the same live probes the Check-up uses, cached for 10 minutes. The Check-up now covers all core services too.
- **Roblox and TikTok:** Roblox opens in a keep-alive web tab with pointer-lock/gamepad permissions, a server-side roblox.com cookie jar, X-CSRF-Token passthrough, a Roblox-only WebSocket relay and a readiness check with a Retry button. TikTok Proxy mode reports load state with `postMessage` (no cross-origin body reads) and a 12 s fallback notice; Embed mode reloads once after 6 s and then shows Mirror/Proxy hints; Mirror plays through `GET|HEAD /api/tiktok/media?url=&pt=` (signed token, host allowlist, Range 200/206/416, `Cache-Control: private, max-age=3600`, no Set-Cookie); the cookie jar keeps expiry, drops empty/expired cookies, uses a 7-day TTL and 80-cookie cap, and still reads old string entries; `/api/proxy` allows PUT/PATCH/DELETE for tiktok.com with the token check and 512 KB limit; short links check the redirect Location first and `/photo/` ids work.
- Service worker updates never reload under a live game, call or proxy frame; the new version applies on the next full load.

### Music (full songs)

- **Apps & Tools → Music** searches free, legal full-length songs with no API keys: Audius (`api.audius.co/v1/tracks/search`, full songs from `/v1/tracks/{id}/stream?app_name=Nexus`) and Internet Archive netlabels (`archive.org` `collection:netlabels AND mediatype:audio`, MP3 files from `archive.org/download/{id}/{name}`).
- The built-in player dock plays, pauses, seeks (archive.org Range seeking and the Worker stream both support it), skips back/forward, mutes, and sets volume; queue, shuffle, repeat (off / all / one), playlists, and favorites stay on this device. The mini player follows you across other Nexus pages, and the phone lock screen gets play/pause/seek/next controls through the Media Session API.
- The Worker exposes `/api/music/search?q=`, `/api/music/tracks?id=`, and `/api/music/stream?src=…&pt=…` (signed proxy token), so search and playback work even when `audius.co` or `archive.org` is blocked. If the Worker is unreachable, the page searches the two public APIs directly.
- Every tier including Guest can listen; the song keeps playing while you move around other Nexus pages.
- **Pinned songs**: entries in `music.featured` in `catalog.json` show in a **Featured song** row at the top of the Music page and in Quick Search / the command palette. `I Will Survive` by Demi Lovato is pinned from Internet Archive — press Play, Queue, or the heart to save it.

### Internet Cloak

- **Always on:** web addresses you open in Nexus — the Home proxy box, movies, portals, recents, AI answers, YouTube, TikTok, Roblox, and the address bars — open in the **full-window Internet Cloak** (`/cloak`) instead of the in-app Proxy Browser frame. Switch it off any time in **Settings → Preferences → “Always use Internet Cloak”** to go back to the Proxy Browser frame (its Direct, Snap, Back/Forward, and Reload still work there).
- Internet Cloak is in the **sidebar** under Main on every page, and its buttons are never disabled. Open `/cloak` directly (or with `#<web address>` or `?url=<web address>`) for the full-window browser inside Nexus: a small top bar with the address box, **Go**, **Back**, **Forward**, **Reload**, **Open original** (the real page in a new tab), and **Exit** (back to Nexus), and a large frame below that shows the proxied page. On phones the address box takes the first row and the buttons stay compact.
- Links, forms, redirects and images stay routed through the Nexus proxy. In cloak mode, rewritten links and GET form actions carry `cloak=1` and are routed back through the Nexus proxy — including links added later by page scripts — `target="_blank"` links stay in the frame, POST forms still work, and the bar keeps its own saved pages (in this browser's `localStorage`) so **Back**, **Forward**, **Reload**, and reopening `/cloak` return to the page you were on. Reload makes a fresh request and recovers from an expired proxy session. The page says: **“Public pages only. Do not enter passwords or payment details. This is not a VPN.”**
- The proxy keeps the page's own `<base>`, rewrites `formaction`, `background`, `data`, `cite`, `manifest`, lazy-load and `srcset` attributes, meta refresh URLs, and HTML-escaped (`&amp;`) links; it rewrites against the final address after redirects and stops if a redirect lands on a private or unsafe address.
- Private and unsafe addresses are blocked before fetching: `localhost`, `.local`, `.internal`, `.lan`, `.home.arpa`, single-word hostnames, `10.x`, `127.x`, `172.16–31.x`, `192.168.x`, link-local, multicast, documentation and NAT64 ranges, IPv4-mapped IPv6, 6to4, and `file://` and `data:` links. Typing one of those (or `localhost:3000`) in the cloak address box shows a clear error page instead of a web search.
- **Nexus Lens:** the cloak top bar has a **Lens** button that opens a side panel which already knows the page you are reading. Quick buttons run Summarize, Key points, Explain simply, Study notes, Quiz me, and Translate (ES), and the text box asks your own question about the page. The cloak and its proxied iframe share the Worker origin, so the panel reads `iframe.contentDocument.body.innerText` — visible text only. It never reads input values, so password fields are never captured. The page's text (capped at 4,200 characters) is sent only when you press a button or Ask, through `POST /api/lens/chat`, which authenticates with the signed proxy token (`pt`), mints a short-lived session for the same account, and runs the normal free Multi-AI Hub failover chain. Answers show which free provider replied; failures show a clear message with **Retry**; a page with no readable text says so. The panel sits inside the cloak page, so Tab Cloak covers it too, and on phones it takes the full cloak window.

### Web proxy

- Nexus uses its own Cloudflare Worker proxy (`/api/proxy?url=&pt=`). It rewrites HTML pages and CSS URLs, follows up to 5 redirects itself (keeping the final address as the base for relative links), validates every redirect, and blocks private, local, and internal addresses before fetching.
- Static assets (images, fonts, scripts, stylesheets after CSS rewriting, and media) are cached at the edge for up to an hour (5 minutes for unhashed files) and served with `X-Portal-Cache: HIT/MISS`. Requests with `Range`, `Authorization`, or `Cookie` skip the cache, and HTML pages are always rewritten fresh.
- Ads and trackers are filtered: common ad hosts (doubleclick.net, googlesyndication.com, taboola.com, outbrain.com, and similar) are blocked in fetch, XHR, open, sendBeacon, and EventSource, ad slots are hidden with CSS, and ad script/img/iframe tags are neutralized. `target="_blank"` links stay in the same frame, and popups only open after a real click.
- If a page is unreachable, the Worker retries once through the Backup Relay (GET/HEAD only) and otherwise shows an error page with **Try again** and **Open original site** links.
- Built-in search (`/api/search?q=&lucky=`) uses Bing first, then DuckDuckGo HTML, then Wikipedia, strips tracking parameters, and caches queries for 10 minutes. The Web Proxies address bar searches the web when you type words instead of a URL, and **I'm feeling lucky** opens the top result through the proxy.
- The panic key (default `Ctrl+Shift+X`, or `Alt+X` on Chromebooks) shows a plain Classroom-style page with a green document favicon and restores everything on Escape or a fake-link click. Changing the panic key, the proxy token, and the daily proxy limits work exactly as before.
- **More free relays and APIs**: AllOrigins (`https://api.allorigins.win/raw?url=`) is listed after the Backup Relay; it can be slow (timeout 15 s). YouTube search also tries Invidious Choco (`https://yt.chocolatemoo53.com`) after Materialio. TikTok resolver APIs live in `tiktok.apiBases` (TikWM today; other free TikTok APIs tested on 2026-12-23 needed a key or were down). Public relays are best-effort, can be rate-limited, and can stop working at any time; the Worker is still first and is the only one that keeps the signed-in proxy token.
- **Health check cap**: each run checks up to 16 proxy relays and up to 16 YouTube/TikTok mirrors (32 targets, each with its 4 s probe), all in parallel, with one KV snapshot write. Proxies no longer push mirrors out.
- **Add a second Worker (optional)**: deploy the same `worker.js` as a second free Cloudflare Worker and add it to `catalog.json` `proxies` as a non-builtin node with base `https://<second-worker>/api/proxy?pt={pt}&url={url}`. It only shares the signed-in proxy token when it uses the same `TOKEN_SECRET`; otherwise use it only for public pages, not user pages.

### Proxy status

- The header status badge shows **Proxy online**, **Proxy issue**, or **Checking…** from the health data saved in this browser and the daily Worker check (`/api/healthcheck`). It runs no new network check on every page load; tapping it opens Web Proxies.
- Web Proxies has a simple **Service status** list for the **Backup Relay** and the **YouTube** and **TikTok mirrors**, reusing the saved health cache, with an **Online / Offline / Checking… / Not checked yet** badge and how many mirrors are responding.

### How Nexus Works (trust page)

- Sidebar → **How It Works** (also linked from Home, Web Proxies and the cloak start page) explains plainly: you paste a link, Nexus fetches the page, sites see Nexus instead of you, links stay inside Nexus, and what Nexus does **not** do — no logins, no payments, not a VPN, no bulk scraping, no ads or tracking, no browsing history on the server, and it cannot fix every site.

### Roblox

- **Social & Media → Roblox** (or `#/roblox`) opens the Roblox hub: **Open Roblox**, Discover, Charts, the 12 popular games — Blox Fruits, Adopt Me!, Brookhaven RP, Murder Mystery 2, Grow a Garden, Doors, Piggy, Tower of Hell, Arsenal, Work at a Pizza Place, Natural Disaster Survival, and Pet Simulator 99 — and an **All Roblox games** box.
- **All Roblox games** calls `GET /api/roblox/games?q=&sort=&token=` (signed-in users). With a search it uses Roblox's public `search-api/omni-search` and returns up to 40 unique games plus `nextToken`. With no search it uses `explore-api/v1/get-sort-content` with `top-trending`, `top-playing-now`, `up-and-coming`, `fun-with-friends`, or `top-revisited` (unknown sorts use `top-trending`) and returns up to 60 games. If a chart call fails, it tries omni-search with that chart's plain name and says so in `source`.
- Icons come from `thumbnails.roblox.com/v1/places/gameicons` (up to 60 ids, retried once after 400 ms on 429, cached in memory for about 60 seconds). Chart results and icons stay in memory for about 60 seconds; nothing is written to KV. If icons fail, cards still show the box icon.
- Every game card opens the real `https://www.roblox.com/games/<placeId>` page inside the in-app Browser Sandbox (nothing leaves Nexus), with a Copy link button. The next page token carries the Roblox `sessionId` inside it so "Load more games" asks with the same session.
- Roblox pages use the in-app proxy browser and its normal headers. If a page says “Open app”, close that prompt and use Roblox's own “Play in browser” where available. Signing in inside the frame uses Roblox's own cookies and may be limited; Nexus does not share one login cookie jar between users. Roblox desktop-app prompts and public API outages can still block a game.

### Movies (Xies Movies inside Nexus)

- **Entertainment → Movies** plays full films right inside Nexus, with no redirects, no new tabs and no trailers: press **Play full movie** and the whole film starts in the page.
- The old external streaming platform links were removed. The page only streams films from the Internet Archive.
- **Xies Movies is in it**: the same popular movie rows the Xies Movies hub shows (Trending Movies, Action & Adventure, Comedy, Kids & Family, Sci-Fi & Fantasy, from the iTunes Store `topmovies` RSS) load on the page; press a poster and Nexus looks for the whole film on the Internet Archive by title (and year) and plays it here.
- Films come from the same Internet Archive collections and safety filter the Xies Movies hub searches — `feature_films`, `classic_films`, `SciFi_Horror`, `film_noir`, `comedy_films`, `animationandcartoons`, `silent_films`, `western_films`, `documentary_films` — and genre chips filter them (Action, Animation, Classic, Comedy, Documentary, Drama, Horror, Mystery, Romance, Sci-Fi, Western). That is about 47,000 films instead of the old public-domain-only feature films.
- New or copyrighted films are still not included — for example the 2026 “Avengers: Doomsday” is not playable — while the 1928 “Doomsday” and “The Doomsday Machine” (1972) are included.
- **Featured films** (34, in this order): Night of the Living Dead (1968), The Little Shop of Horrors (1960), Nosferatu (1922), The Last Man on Earth (1964), The Most Dangerous Game (1932), House on Haunted Hill (1959), Carnival of Souls (1962), His Girl Friday (1940), Things to Come (1936), Secret Agent (1936), Horror Express (1973), The Brain That Wouldn't Die (1962), Dementia 13 (1963), White Zombie (1932), Teenagers from Outer Space (1959), Manos: The Hands of Fate (1966), A Bucket of Blood (1959), The Wasp Woman (1959), The Killer Shrews (1959), Voyage to the Planet of Prehistoric Women (1967), Reefer Madness (1938), The Flying Deuces (1939), Steamboat Bill, Jr. (1928), The General (1926), The Cabinet of Dr. Caligari (1920), Scarlet Street (1945), Meet John Doe (1941), McLintock! (1963), The Stranger (1946), Suddenly (1954), The Phantom of the Opera (1925), The Lost World (1925), Doomsday (1928), and The Doomsday Machine (1972). They live in `catalog.json` under `movies.featured` with `id`, `title`, `year`, `file`, `duration` and `description`.
- Search uses those same Internet Archive film collections (about 47,000 films, mostly older titles, some with low picture quality). Leave the search box empty to browse all, or pick a genre chip; a text search ignores the genre.
- **Worker endpoints**:
  - `GET /api/movies/popular` (signed-in users) returns the Xies Movies rows from the iTunes Store `topmovies` RSS (`{ ok, source, rows: [{ id, title, items: [{ id, title, year, genre, description, poster, appleUrl }] }] }`), cached in memory for 10 minutes. Errors → 502 `MOVIES_UNAVAILABLE`.
  - `GET /api/movies/search?q=&genre=&page=` (signed-in users) searches `mediatype:movies AND (collection:feature_films OR collection:classic_films OR collection:SciFi_Horror OR collection:film_noir OR collection:comedy_films OR collection:animationandcartoons OR collection:silent_films OR collection:western_films OR collection:documentary_films)` with the Xies Movies safety filter, 24 rows per page (page 1–20), and returns `{ ok, query, genre, source, page, total, hasMore, items: [{ id, title, year, description, downloads, poster }] }`. Errors return status 502 with code `MOVIES_UNAVAILABLE` and the message “Movies did not load (…). Try again in a moment.”
  - `GET /api/movies/play?id=` or `?title=&year=` (signed-in users) checks the Archive metadata first. A film is allowed when its `licenseurl` is public domain, when it is in one of the film collections above, or when it is in `catalog.movies.featured`; anything else returns 403 `MOVIE_NOT_PUBLIC_DOMAIN`. With no `id`, it searches `mediatype:movies AND title:("<title>") [AND year:YYYY]` the way the Xies Movies “Find full movie” button does. It picks the smallest MP4 over 1 MB, skipping `_512kb.mp4` and `.ia.mp4` files when a better one is there, and returns `{ ok, movie: { id, title, year, description, file, duration, sizeMB, licenseurl, poster } }`. Bad id → 400 `BAD_ID`; missing MP4 → 404 `MOVIE_NO_FILE`; missing film → 404 `MOVIE_NOT_FOUND`; other errors → 502 `MOVIE_ERROR`.
  - Playback uses the existing signed stream route `GET /api/music/stream?src=archive&item=<id>&file=<encoded filename>&pt=<proxyToken>` with Range support (206 and `Accept-Ranges: bytes`), now accepting both audio and video. Without a proxy token the page falls back to `https://archive.org/download/<id>/<file>`.
- The only network calls on the Movies page are `/api/movies/popular`, `/api/movies/search`, `/api/movies/play`, and the stream route (or the direct archive.org fallback when there is no proxy token). Posters come from archive.org and the iTunes artwork CDN.

### Device Simulations

Apps & Tools → **Simulations** (`#/chromebook`) now simulates five devices: **Chromebook (ChromeOS)**, **Windows 11**, **MacBook (macOS)**, **iPad (iPadOS)**, and **Android Tablet** — each with its own real screen sizes (1366 × 768 and more; MacBook 1440 × 900 / 1512 × 982; iPad 1180 × 820; Android 1280 × 800, …), zoom 50–150%, fit-to-screen, and full screen.

Each simulation draws that device's own shell around a live Nexus screen, and everything works:

- **Tabs**: open with **+**, switch by tapping a tab, close with **×** (up to 8 tabs); the tab label follows the Nexus page inside the frame.
- **Address bar**: type a Nexus page (`music`, `#/ai`, `nexus music`) or any web address/search. Web addresses open in the in-app proxy browser inside the frame — nothing leaves Nexus.
- **App launcher**: the ChromeOS launcher, Windows Start button and search pill, macOS Launchpad, iPad dock grid, or Android tab counter opens an app grid that jumps the frame to any Nexus app.
- **Quick settings**: the clock/status area opens a panel with the time, date, a volume slider that controls the Music player inside the frame, Wi-Fi / Bluetooth / Night light toggles, **Reload Nexus**, and **Lock**.
- **Lock screen**: big clock, date, your account, and **Unlock** (press Enter or tap Unlock).
- **Back/Forward/Home/Recents** on macOS, iPad, and Android control the Nexus frame's own history.
- The device, screen size, zoom, open tabs, and active tab are saved on this device (`portal.sim.v1`), so the simulation comes back exactly where you left it.

It stays inside Nexus and is meant for checking the layout, gate, tabs, games, AI, and music on a school Chromebook or any other screen.

Nothing in Nexus sends you out to another tab or site: **Open on YouTube**, **Open on TikTok**, **Open original**, **Direct**, video files, catalog links, and links in AI answers open inside the in-app proxy browser (the panic key and cloak still use their own safe URL by design).

## 7. Website Cloak + panic key

Open **Settings → Website Cloak** (or sidebar **Tab Cloak / Panic Mode**):

- **Cloak method**
  - **Tab Disguise** — changes this tab's title and favicon immediately without leaving the page.
  - **about:blank Embed** — opens a new `about:blank` tab containing Nexus in a full-screen iframe, applies the chosen title/favicon, and redirects this tab to your safe URL (default Google).
  - **Off / Reset** — restores the normal title and favicon.
- **Presets**: Google Docs, Google Drive, Calculator, Wikipedia, Google Classroom, Khan Academy, New Tab, or Custom.
- **Custom**: your own tab title and any `https://` favicon image URL (or `data:image/...`).
- **Quick cloak pages**: Google Classroom, Google Docs, Khan Academy, and New Tab each open a simple fake page over Nexus with its own title and favicon; Escape or clicking any fake link brings the page back.
- **Panic key**: default `Ctrl+Shift+X` (`Alt+X` also works on Chromebooks). Pressing it anywhere on Nexus — including the proxy browser — instantly changes the tab title to **Classroom**, swaps the favicon to a green document, and shows a plain white **Classes** page with fake class rows. Pressing `Escape` or clicking any fake link restores the previous title, favicon, and page. The chosen key is saved in `localStorage` as `nexusPanicKey` and can be changed in **Dev Tools → System & Proxy Diagnostics** or in Settings.
- **Safe URL**: defaults to `https://www.google.com/`; used by the about:blank Embed method.
- **Auto-launch** toggle: when on, opening a link with `?cloak=1` opens the cloaked about:blank tab and sends the original tab to the safe URL. A popup blocker can still stop automatic tabs; allow popups once if that happens.

Everything here is saved in `localStorage` and reapplied on reload. Tab Disguise and Off / Reset apply immediately on load. `about:blank Embed` needs a user gesture/popup permission on a fresh top-level load, so use the button or `?cloak=1` with auto-launch.

## 8. PS5 Port

`PS5 Port` keeps its card on the Games page and its `#/ps5` route while `psclaud.com` answers, and opens inside Nexus's own full-frame game view. The destination URL is not shown in the title, rows, or page copy. It opens through your active proxy node; if you are on F-Tier Preview, it counts as a proxied launch. Use **Reload game** or **Open in about:blank** if the frame needs a fresh start.

## 9. Chromebook

Nexus is a static, dependency-free web app. On a Chromebook it runs in Chrome with no install or developer mode:

- open `https://nexus-api.t0uchgrass-4102.workers.dev/` in Chrome — the Worker serves the frontend itself, so school filters that block `raw.githack.com` no longer stop it
- `Ctrl+K` opens Quick Search (the app handles both `Ctrl+K` and `⌘K`)
- keyboard: `Tab` moves through buttons and fields, `Enter`/`Space` activates them, `Esc` exits full screen and closes panels
- full screen works everywhere — use **Full screen** in the top bar or on any page, the full-screen button on every card, or the viewer Full screen buttons for YouTube, TikTok, the Web Proxies browser, PS5 Port, and generated images; the Multi-AI panel, dialogs, the Music player, and Simulations also have their own full-screen buttons. Native Fullscreen API when available, with a full-viewport fallback on phones; `Esc` exits
- keep the tab pinned for one-click access
- optional: Chrome menu → Cast, save and share → Install page as app (if offered by Chrome)
- screen share / Snap Tab use Chrome's standard picker; choose **This tab** to capture the current page

## 10. Optional catalog edits

- Add games, portals, movies, social apps, sounds, quiz sets, proxies, mirrors, and AI models in `catalog.json`.
- `targetUrl` on the `ps5-port` game is the frame destination; the UI deliberately does not display it.
- The Worker imports `catalog.json` at deploy time (catalog version and server defaults), so the auto-deploy workflow rebuilds the Worker when it changes; frontend catalog changes need no deploy because the page loads the Worker's `/catalog.json` from GitHub `main`.
- Daily health checks run on load and through the Cron Trigger (`17 6 * * *` UTC); the fastest working nodes sort first and dead nodes hide from quick lists.

## 11. Free-tier notes and limitations

- No-login AI, proxy, and YouTube/TikTok services are best-effort and rate-limited. Optional keys (Gemini, Hugging Face, Pollinations, LLM7, Freebuff) and binding Workers AI / `PORTAL_KV` make them much more reliable.
- The worker-side proxy is a stateless renderer: it strips frame headers, and most cookies, so authenticated sites that require login inside the iframe may not work (TikTok cookies are kept in `PORTAL_KV` so TikTok.com works). It rewrites the frame's address to the real site path and maps same-origin requests back to the real site, so SPA sites such as Roblox load their real pages. Most games, portals, social apps, and search results open inside the built-in proxy browser, with a **Full screen** button for YouTube, TikTok, the proxy browser, PS5 Port, and generated images.
- In-memory fallbacks reset when the Worker isolate recycles. Bind `PORTAL_KV` if you need global persistence.
- Keep the Dev email list limited to people you trust; set `TOKEN_SECRET` before sharing the site.

## Live Nexus

Open [https://nexus-api.t0uchgrass-4102.workers.dev/](https://nexus-api.t0uchgrass-4102.workers.dev/) — the Cloudflare Worker serves the Nexus frontend and the API from one origin, so it works even when a school filter blocks `raw.githack.com`. The Worker serves `/index.html`, `/styles.css`, `/app.js`, and `/catalog.json` from the public `main` branch, so frontend fixes go live as soon as they are pushed.

A static copy is also available at [https://raw.githack.com/t0uchgrass4102-pixel/nexus/c2fc7d1/index.html](https://raw.githack.com/t0uchgrass4102-pixel/nexus/c2fc7d1/index.html) where that host is allowed.

Enter one of the four Dev emails and leave the code blank to sign in and see the Dev Access animation. Any other email needs a B, C, or F code unless a Dev added it in Guest Mode — then leave the code blank to come in as a Guest (everything except Dev Tools, its own welcome animation). No KV or API-key binding is required for sign-in, Dev Tools, proxies, or AI failover. Bind `PORTAL_KV` only for persistent blacklist/whitelist/Guest Mode/broadcast data.


