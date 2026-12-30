# Orientation Tape and Rogue Relay Intercept Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the MLTK orientation tape to Customer Service and a second, earned broadcast to Ollie's scanner, both from Phase 2.

**Architecture:** The intercept is a fifth zine file with an extra clearance check, announced by the existing tune endpoint. The orientation tape is two "Extra files" uploads played by a cassette module on the held-back Customer Service page. Audio is made by scripts in `docs/audio/`; no MP3 is committed.

**Tech Stack:** Express, TypeScript, Jest, Supertest, plain browser JS, Kokoro, ffmpeg, ElevenLabs. No new site dependencies.

**Spec:** `docs/superpowers/specs/2026-12-30-orientation-tape-design.md`

## Global Constraints

- Neither script contains the card serial, and neither client JS nor the Customer Service page contains the scanner frequency.
- Visible ARG copy stays in character. MLTK is green (Layer A); Beatrix's lines are red/pink (Layer B).
- File names: `ROGUE_RELAY_INTERCEPT.mp3`; extra files `mltk-orientation-side-a.mp3` and `mltk-orientation-side-b.mp3`.
- Masters are uploaded in the admin panel, never committed.
- No ElevenLabs call before Task 5. Never repeat a generation call to retry.
- No CSP change.
- Before each commit: `pnpm test && pnpm run typecheck && pnpm run lint`, then restore `NOTEBOOK_SOURCES.md` and `public/llms-full.txt` if the tests rewrote them unintentionally.

## Review Focus

1. Reader solved the scanner in Phase 1 and returns in Phase 2: tuning again offers the next broadcast (Task 2).
2. Zine cookie but no scanner solve, opening the MP3 link directly: sent to the scanner (Task 2).
3. Audio not uploaded yet: transcript shows and the dead player hides (Tasks 2 and 3).
4. Dial moved while the next broadcast plays: audio stops and the button goes (Task 2).
5. Side B started while Side A plays: Side A pauses (Task 3).

---

### Task 1: Final scripts (owner approves before Task 2)

**Files:**

- Create: `docs/audio/mltk-orientation-tape/SCRIPT.md`, `docs/audio/rogue-relay-intercept/SCRIPT.md`

- [ ] **Step 1:** Copy the owner's two drafts in, with every change listed in the spec. Drop the "Grounding" notes.
- [ ] **Step 2:** Replace the card line with: "By utilizing the hardware override parameters embedded within my 'Space' card, we established an administrative backdoor through the Duct-Tape network."
- [ ] **Step 3:** Replace Ollie's "subterranean underbelly" with "belfry-wired heights of St. Frankly O'Scary".
- [ ] **Step 4:** Before "Beat Box out, fam!" on Side B, add: "And if you fancy the full story, find Ollie's scanner and have a proper twiddle of the dial, innit?"
- [ ] **Step 5:** Run `grep -rnE "0408|basement|Huey|breeched" docs/audio/mltk-orientation-tape docs/audio/rogue-relay-intercept`. Expected: no output.
- [ ] **Step 6:** Commit, then get the owner's approval of both scripts.

### Task 2: The earned second broadcast

**Files:**

- Modify: `src/zineFiles.ts`, `src/phaseAccess.ts`, `src/radioUnlock.ts`, `db.ts`, `public/ollies-radio-scanner.html`, `public/radio_scanner_utils.js`
- Test: `radio_unlock.test.js`, `radio_scanner_utils.test.js`, `phase_access.test.js`, `zine_files.test.js`

**Interfaces:**

- Consumes: `isPhaseReached(phase, activePhase)` from `src/extraFiles.ts`; `hasEarlyAccess(req)`; the approved intercept script.
- Produces: `ZineFile.needsRelayClearance?: boolean`; tune response field `nextBroadcast?: { title: string; transcript: string; audioUrl: string }`.

- [ ] **Step 1: Write failing server tests** (set the phase with `setActivePhase` from `db`):
  - Phase 1 and both 1.5 phases: a correct tune has no `nextBroadcast`.
  - Phase 2, with an existing clearance cookie: `nextBroadcast.audioUrl` is `/ROGUE_RELAY_INTERCEPT.mp3`, and its transcript does not match `/0408/`.
  - Phase 2, wrong frequency: body is exactly `{ status: 'static' }`.
  - `GET /ROGUE_RELAY_INTERCEPT.mp3`: Phase 1 with both cookies 403; Phase 2 with no cookie 302 to `/system-override`; zine cookie only 302 to `/ollies-radio-scanner`; both cookies and no upload 503.
  - `ZINE_FILES` has length 5.
- [ ] **Step 2:** Run `pnpm test radio_unlock phase_access zine_files`. Expected: the new tests fail.
- [ ] **Step 3:** Add the file to `ZINE_FILES` (key `zine/ROGUE_RELAY_INTERCEPT.mp3`, title `Rogue Relay Intercept`, `needsRelayClearance: true`). In `MLTK_PHASES`, hold it back in `phase1`, `phase1_5_email1` and `phase1_5_email2`; make it active in `phase2` and `phase2_5`.
- [ ] **Step 4:** In the middleware, after the zine cookie check, redirect to `/ollies-radio-scanner` when `needsRelayClearance` is set and `hasEarlyAccess(req)` is false. In the tune route, add `nextBroadcast` when `isPhaseReached('phase2', await getActivePhase())`.
- [ ] **Step 5:** Run the same tests. Expected: PASS.
- [ ] **Step 6: Write failing scanner page tests:** button `#next-broadcast` is hidden without `nextBroadcast` and shown with it; clicking it types the new transcript and sets `#audio-source` to its URL; moving the dial hides it and pauses the audio; an audio error hides the player and leaves the transcript.
- [ ] **Step 7:** Add `<button type="button" id="next-broadcast" hidden>` below the transmission box, labelled `>> NEXT BROADCAST: ROGUE RELAY`, with a `:focus-visible` style. Extract the play-and-type part of `lockIn` into `playBroadcast(broadcast)` and use it for both.
- [ ] **Step 8:** Run `pnpm test radio_scanner_utils`. Expected: PASS. Commit.

### Task 3: The cassette on Customer Service

**Files:**

- Create: `public/orientation_tape_utils.js`, `orientation_tape_utils.test.js`
- Modify: `public/mltk-customer-service.html`

**Interfaces:**

- Produces: `setupOrientationTape(): void`, exported in the UMD style of `radio_scanner_utils.js`.

- [ ] **Step 1: Write failing tests:** starting one side pauses the other; an audio error hides only that side's player and keeps its transcript; the page source does not match `/104\.?9|0408/`; every Beatrix line has class `rogue-line`.
- [ ] **Step 2:** Run `pnpm test orientation_tape_utils`. Expected: FAIL.
- [ ] **Step 3:** Add a section titled `EMPLOYEE ORIENTATION // CASSETTE DIR-094` below the inquiry form: for each side, an `<audio controls preload="none">` with source `/files/mltk-orientation-side-a.mp3` or `-side-b.mp3`, and a `<details>` transcript from the approved script. Let the page scroll: `body, html` currently centre one fixed-height box. Any glitch animation stops under `prefers-reduced-motion`.
- [ ] **Step 4:** Implement `setupOrientationTape` and call it from the page. Run the tests. Expected: PASS.
- [ ] **Step 5:** Check the page at 390px and 1280px wide with Playwright: no overlap with the header, and the form still submits. Commit.

### Task 4: MLTK's voice (free)

**Files:**

- Create: `docs/audio/mltk-orientation-tape/mltk-lines.tsv`
- Modify: `docs/audio/README.md` (cast sheet, episode table), `public/releases.html`

- [ ] **Step 1:** Voice MLTK's opening line with Kokoro `bm_george`, `bm_daniel` and `bf_emma` using `tools/oss-voice.py`. Send the owner the three samples to choose from.
- [ ] **Step 2:** Voice all MLTK lines with the chosen voice. Expected: one WAV per TSV line.
- [ ] **Step 3:** In "About the Unknown audio", say Kokoro voices the off-air tapes and MLTK's automated announcements. Commit without the WAVs.

### Task 5: Record, mix, publish (after 2027-01-16)

**Files:**

- Create: `build.sh` in `docs/audio/mltk-orientation-tape/` and `docs/audio/rogue-relay-intercept/`
- Modify: `docs/audio/README.md`

- [ ] **Step 1:** Check ElevenLabs' current terms on commercial use and tell the owner whether a paid plan is needed. Confirm the credit balance is at least 4,500.
- [ ] **Step 2:** Get the owner's approval of Beatrix's voice from a short sample.
- [ ] **Step 3:** Record one take per character per script, following "Making an episode" in `docs/audio/README.md`.
- [ ] **Step 4:** Write each `build.sh <takes dir> <output>`, reusing the levelling and radio filters in `104.9-pirate-intercept/build.sh`. Orientation outputs one file per side.
- [ ] **Step 5:** Check each output: mono 128 kbps, -16 to -17 LUFS, true peak under -1.5 dBFS.
- [ ] **Step 6:** Commit the build scripts. The owner listens, then uploads the intercept under "Zine files" and both sides under "Extra files" (Phase 2, anyone, link only, on).
