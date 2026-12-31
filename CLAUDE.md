# CLAUDE.md

Guidance for Claude Code (and any other coding agent) working in this repository.

## What this project is

The website for **3minsto9 Operations** (real studio, Wendover UK) and the **Unknown** ARG.
Source material — lore, puzzle specs, design briefs, broadcast scripts — lives in the owner's
Google Drive folder **"Welcome To Unknown"**. Treat Drive as the canon; the site implements it.

The site has two sides that must stay visually and tonally separate:

| Side                    | Voice                            | Pages (in `public/`)                                                                                                                                                                                                                                      |
| ----------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Studio** (real world) | Plain, professional              | `index`, `surface-home-page`, `studio-*`, `developer-blog`, `releases`, `business-*`                                                                                                                                                                      |
| **ARG** (in-universe)   | Diegetic, never breaks character | `system-override`, `mltk-*`, `press-twins-collusion`, `104.9-global-directives`, `secure-data-drop-page`, `nova-*`, `ollies-radio-scanner`, `biribi-lockers`, `timmykins-emporium`, `team-rabbit-hack`, `arg-progress-dashboard`, `in-universe-404-error` |

Inside the ARG, two layers coexist (the "Layer A / Layer B" rule from Drive):

- **Layer A — MLTK** (the corporate monolith): clean, rigid, green-terminal or sterile 1950s civic styling.
- **Layer B — Team Rabbit** (the vandals): red/pink, glitchy, "injected" modules. Rogue tiles on the
  surveillance dashboard use `isRogue: true`.

Never put out-of-character text (dev notes, "placeholder", TODOs) in visible ARG copy.

### Studio brand (logo & palette)

The studio logo is the minimalist clock face (quarter arc from 9 to 12, red hand) — the "constant
publisher stamp" from the Drive timeline doc. Source SVGs live in `public/brand/`:
`3minsto9-logo*.svg` (full mark with numerals; `-dark` for dark backgrounds, `-tile` with background),
`3minsto9-mark*.svg` (arc + hand only, for small sizes), plus `public/favicon.svg` (adapts to dark mode).
PNG exports (`favicon.png`, `brand/apple-touch-icon.png`, `brand/icon-*.png`, `brand/og-image.png`,
`brand/3minsto9-logo*-600.png`) are rendered from those SVGs — re-export them if the SVGs change.

Palette — light: charcoal `#3D4144`, deep red `#9E1324`, paper `#FAFAF8`. Dark: background `#1B1A16`,
cream `#F8F5E4`, warm grey `#7F7B73`, same red (brightened to `#E0313F` for small marks on dark).
These are studio-only; ARG pages keep their own MLTK / Team Rabbit styling and `mltk-favicon.svg`.

## Release phases (the most important system)

`db.ts` → `MLTK_PHASES` defines what is live. The admin panel (`/admin`) sets the active phase
(stored in Redis key `config:active_phase`, default `phase1`). Its Activate buttons set the **live**
phase: the public site changes immediately, so there is no preview or draft step. Changing phase
rewrites each dashboard tile's `status` (`active`/`locked`) to match `activeModules` /
`heldBackModules`.
On start-up the server re-applies the active phase to the stored tiles (and adds new default
tiles) whenever `MLTK_PHASES` or `DEFAULT_DASHBOARD_CONFIG` changed since the last sync
(`syncDashboardWithPhase`, fingerprint in `config:dashboard_phase_sync`), so a deploy needs no
manual phase re-select; per-tile admin changes are kept until the definitions change again.

- Current focus: **Phase 1 — Zine Launch**. See `docs/PHASE1_GAP_REPORT.md` for its state.
- The physical zine (_The Unknown Field (MINE) Guide, Vol. 0_) back-cover QR points to
  `https://3minsto9.co.uk/system-override`. The zine password is printed on Beatrix's card.
- Phase gating is enforced **server-side** in `src/phaseAccess.ts`: any path listed in the active
  phase's `heldBackModules` gets `public/held-back.html` (403; `held-back-studio.html` for `studio-*`
  pages) unless the request has a valid admin session (admins can preview). Zine downloads (`ZINE_FILES`, `src/zineFiles.ts`) also need the `zine_access`
  cookie, which `/api/verify` sets when the reader enters the zine serial; otherwise they redirect
  to `/system-override`. A download that hasn't been uploaded yet gets the in-universe
  `public/transmission-pending.html` (503).
- **Finished zine files never go in this repository** (it is public). The owner uploads them under
  "Zine files" in the admin panel; they are kept in a private Upstash Blob bucket
  (`UPSTASH_BLOB_TOKEN`) and streamed through the server, so readers never see a storage link.
- **Extra files:** the owner can add any other download (PDF, image, audio, MP4, ZIP; 50 MB) under
  "Extra files" in the admin panel, with no code change. `src/extraFiles.ts` keeps the details (phase
  it opens in, zine password or anyone, listed or link only, on/off) in the Redis hash `files:extra`
  and the bytes in the same private bucket (`src/fileStorage.ts`). They are served at `/files/<name>`
  by `src/phaseAccess.ts`; a file that is off, too early or missing gets the same held-back page.
  Never add web page types (HTML, SVG): they could run script on this site. Never create
  `public/files/`.
- **Reference guides (admin-only):** `private/reference-guides/` holds watermarked, studio-built
  stand-ins for the three zine downloads (`pnpm run build:downloads`, source in `scripts/downloads/`).
  They exist only to check commissioned art against: never copy them into `public/`, and never show
  them to artists, who are briefed blind. Admins download them from the admin panel
  (`/api/admin/reference-guides/:file`, `src/referenceGuides.ts`).
- Player journey: `/system-override` (serial → email, `public/system_override_utils.js`) →
  `/secure-data-drop-page` (downloads). Emails are stored in Redis and copied to MailerLite when
  `MAILERLITE_API_KEY` / `MAILERLITE_GROUP_ID` are set (`src/mailerlite.ts`).
- Sign-up also sets the signed, httpOnly `mltk_citizen` cookie (`src/citizenIdentity.ts`) so in-world
  tools can recognise the subscriber without asking for their email (and can't be pointed at someone
  else's). The Five Finger Wheel uses it: `POST /api/wheel/spin` (`src/wheelOutcome.ts`) picks the
  outcome server-side, records a subscriber's first result (later spins return the same one) and adds
  them to the `MAILERLITE_WHEEL_GROUP_<FINGER>` group whose automation sends the outcome email.
- **Ollie's radio scanner / early Phase 1.5:** the scanner is live from Phase 1. Its dial posts to
  `POST /api/radio/tune` (`src/radioUnlock.ts`), which checks the Uncut Puzzle's 4-digit code
  (canon 1049 = 104.9 FM; `RADIO_UNLOCK_CODE` overrides, 1000–1080 only) server-side. A licensed reader
  (zine cookie) who hits it gets the broadcast and the signed `relay_clearance` cookie, which lets
  them into the `phase1_5_email1` modules before the site moves on (`src/phaseAccess.ts`). The code
  and broadcast never go in client JS. Solve counts are in the admin panel. From Phase 2 a solved scanner
  also offers the Rogue Relay Intercept (`needsRelayClearance` in `src/zineFiles.ts`).
- **Orientation tape:** the cassette on `/mltk-customer-service` plays two "Extra files" uploads,
  `mltk-orientation-side-a.mp3` and `-side-b.mp3` (Phase 2, anyone, link only). Never put the scanner
  frequency on that page.
- **Biribi parcel lockers (Phase 2.5):** `/biribi-lockers` is held back in every phase before
  `phase2_5`. A hub (1-380) and a door (`0`, `00`, `1`-`36`; `0` and `00` differ) go to
  `POST /api/biribi/pull` (`src/biribiLockers.ts`), which checks the phase itself and returns a
  parcel or a misdelivery. Parcels are kept in Redis (`src/biribiParcels.ts`) and managed from
  "Biribi parcels" in the admin panel. Hub ranges set the region (1-200 City of Everywhere, 201-300
  Town of There, 301-352 Virtue Villages, 353-380 Dead Zones) and are **fixed once any address has
  been printed**. **Never commit live parcel addresses or contents** (code, tests, docs or commit
  messages): this repository is public. Use obviously fake parcels.

When adding an ARG module: add it to the right phase lists in `MLTK_PHASES`, add a dashboard tile in
`DEFAULT_DASHBOARD_CONFIG` if it should appear there, add new download files to
`ZINE_FILES` in `src/zineFiles.ts`, and add it to the sitemap/maintenance file sets in
`server.ts` if relevant.

## Architecture

- `server.ts` — Express app: security headers, maintenance/lockdown middleware, clean URLs
  (`.html` → 301 to extensionless), `/api/verify` (zine password, rate limited, timing-safe),
  `/api/emails/collect`, `/api/phases`, `/api/dashboard-config`, sitemaps, `llms.txt`.
- `db.ts` — config store (Upstash Redis with in-memory fallback + 2s cache), phases, dashboard tiles, emails.
- `src/routes/admin.ts`, `src/middleware/adminAuth.ts` — admin API (cookie auth + CSRF token).
- `public/` — static pages. Shared browser logic lives in `public/*_utils.js` using a UMD-style
  `if (typeof module !== 'undefined' && module.exports)` export so Jest can import it.
- `wiki_boilerplate/` — stripped-down template for other projects. **Not** part of the live site;
  don't edit it when changing the ARG.

## Commands

```bash
pnpm install          # if Cypress binary download fails offline: CYPRESS_INSTALL_BINARY=0 pnpm install
pnpm test             # Jest unit tests (root *.test.js and __tests__/)
pnpm run typecheck
pnpm run lint
pnpm run dev          # local server on :3000 (AUTH_PASSWORD optional outside production)
pnpm run test:e2e:playwright   # in this cloud sandbox, point launchOptions.executablePath at /opt/pw-browsers/chromium
```

Run `pnpm test && pnpm run typecheck && pnpm run lint` before committing. A husky pre-commit
hook runs formatting; CI auto-fixes Prettier/ESLint on push.

**Side effect:** the Jest suite (`__tests__/notebookSources.test.ts`) regenerates
`NOTEBOOK_SOURCES.md` and `public/llms-full.txt`. If you didn't intend to change those,
`git checkout NOTEBOOK_SOURCES.md public/llms-full.txt` before committing.

## Rules learned the hard way

Detailed history lives in `.jules/` (notes left by the previous agent — `bolt.md` performance,
`sentinel.md` security, `palette.md` accessibility). Read the relevant file before touching that area.
The essentials:

- **Security headers:** `server.test.js` asserts exact CSP/header strings. Change both together.
- **Path-based locks** (phases, downloads, maintenance, lockdown) must compare
  `resolveRequestPath(req.path)` (`src/requestPath.ts`), never the raw or merely decoded path.
- **Never publish `public/` to a static host.** GitHub Pages (`static.yml`) only forwards old
  addresses to the real site; a static copy has no phase gate or password check.
- **No secrets in client JS.** Passwords are checked server-side via `/api/verify`; never add a
  client-side fallback or hardcoded code.
- **Bound every in-memory map** (rate limits etc.) with O(1) eviction.
- **Sanitize CSV exports** (prefix `'` on cells starting with `= + - @ \t \r`).
- **All auth routes share the central rate limiter** in `adminAuth.ts`.
- **Accessibility:** `:focus-visible` styles on custom controls; dynamic dialogs need
  `role="dialog"`, `aria-modal`, focus management and Escape; success/error messages need
  `role="alert"`/`aria-live`; range sliders need `aria-valuetext`.
- **Performance:** use `requestAnimationFrame` (not tight `setInterval`) for typing/glitch effects;
  `IntersectionObserver` instead of scroll handlers.

## Git

- Work on the assigned feature branch; don't push to `main`.
- Commit messages: imperative, describe the change and why.
