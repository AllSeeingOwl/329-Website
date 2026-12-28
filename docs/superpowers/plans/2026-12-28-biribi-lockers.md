# Biribi Parcel Lockers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `/biribi-lockers`, where a correct hub and door opens a written story piece managed from the admin panel.

**Architecture:** Parcels live in Redis behind one storage module. A public endpoint checks an address and returns a parcel or a misdelivery; admin endpoints manage parcels. The page is static HTML with its logic in a testable `public/*_utils.js` file.

**Tech Stack:** Express, TypeScript, Upstash Redis, Jest, Supertest, plain browser JS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-biribi-lockers-design.md`

## Global Constraints

- This repository is public: no live address or parcel text in code, tests, docs or commits. Tests use obviously fake parcels.
- Hubs are 1-380. Doors are the strings `0`, `00`, `1` to `36`.
- Regions: 1-200 `everywhere`, 201-300 `there`, 301-352 `village`, 353-380 `dead`.
- 20 pulls per IP per 15 minutes, using a bounded map with O(1) eviction (copy the pattern in `src/wheelOutcome.ts`).
- No betting, stakes, credits or purchasable spins. No personal data stored.
- Visible page copy stays in character. No CSP change.
- Before each commit: `pnpm test && pnpm run typecheck && pnpm run lint`, then restore `NOTEBOOK_SOURCES.md` and `public/llms-full.txt` if the tests rewrote them unintentionally.

## Review Focus

1. Hub typed as `007` or `7` with spaces: treated as hub 7 (Task 3).
2. Door `0` confused with `00`: they are different addresses everywhere (Tasks 2 and 3).
3. Lever pulled again while the lights are running: ignored, one request only (Task 5).
4. Parcel text containing HTML or line breaks: tags appear as typed, line breaks are kept (Task 5).
5. Moving a parcel onto an occupied address: refused, and both parcels survive (Task 2).

---

### Task 1: Make the admin phase control change the live site

The panel's Activate button writes only `config:phases`. The live phase is `config:active_phase`, so today the button reports success while the site stays on Phase 1. The working endpoint, `POST /api/admin/phases/set`, has no button.

**Files:**

- Modify: `public/admin/index.html` (`fetchPhases` and the phases section text)
- Test: `__tests__/adminPhasePanel.test.ts`

**Interfaces:**

- Consumes: `GET /api/phases` returning `{ activePhaseId, phases: [{ id, name, activeModules, heldBackModules }] }`; `POST /api/admin/phases/set` with `{ phaseId }`.

- [ ] **Step 1: Write failing tests.** Load the admin page's inline script in jsdom with a stubbed `fetch`. Assert that every phase from `/api/phases` gets a card; only `activePhaseId` is marked ACTIVE; and clicking Activate, after confirming, posts `{ phaseId: 'phase2' }` to `/api/admin/phases/set` with the CSRF header. Cancelling the confirmation sends nothing.
- [ ] **Step 2: Run** `npx jest __tests__/adminPhasePanel.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Switch `fetchPhases` to those endpoints. Remove Deactivate, since exactly one phase is always live. Refresh phases, dashboard modules and the audit log after a change. Leave the old API endpoints alone.
- [ ] **Step 4: Run the test again.** Expected: PASS.
- [ ] **Step 5: Commit** "Make the admin phase control change the live phase".

### Task 2: Parcel storage

**Files:**

- Create: `src/biribiParcels.ts`
- Test: `__tests__/biribiParcels.test.ts`

**Interfaces (produces):**

```ts
export interface BiribiAddress {
  hub: number;
  door: string;
}
export interface BiribiParcel extends BiribiAddress {
  sender: string;
  title: string;
  text: string;
  active: boolean;
}
export type StoredBiribiParcel = BiribiParcel & { id: string; opens: number }; // id: '12-00'
export const parseAddress: (hub: unknown, door: unknown) => BiribiAddress | null;
export const parseParcel: (body: unknown) => BiribiParcel | null;
export const listParcels: () => Promise<StoredBiribiParcel[]>; // by hub, then 00, 0, 1-36
export const findActiveParcel: (address: BiribiAddress) => Promise<BiribiParcel | null>;
export const createParcel: (p: BiribiParcel) => Promise<'ok' | 'taken' | 'full'>;
export const updateParcel: (id: string, p: BiribiParcel) => Promise<'ok' | 'taken' | 'missing'>;
export const deleteParcel: (id: string) => Promise<boolean>;
export const recordOpen: (address: BiribiAddress) => Promise<void>;
export const resetBiribiParcels: () => void; // tests
```

- [ ] **Step 1: Write failing tests** for:
  - `parseAddress('007', '00')` gives `{ hub: 7, door: '00' }`; `' 7 '` and the number `7` also give hub 7. Hubs `0`, `381`, `1.5`, `''` and doors `'37'`, `'07'`, `'000'`, `0` give `null`.
  - `parseParcel` trims, and rejects an empty or non-string field, sender over 80, title over 120, text over 5000 characters, or a non-boolean `active`.
  - A parcel at `12-0` is not found at `12-00`.
  - Creating on a used address gives `'taken'`; a 201st parcel gives `'full'`.
  - Moving to a free address keeps the open count. Moving to a used one gives `'taken'` and leaves both parcels unchanged.
  - `findActiveParcel` returns `null` for a switched-off parcel.
  - With Redis mocked, a failed read rejects. With `NODE_ENV=production` and no Redis, reads and writes reject.
- [ ] **Step 2: Run** `npx jest __tests__/biribiParcels.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use hash `biribi:parcels` (field = id, value = JSON) and hash `biribi:opens` (`HINCRBY`). Create with `HSETNX`; move by `HSETNX` on the new id before deleting the old one. The Upstash client may return JSON already parsed, so accept both forms. Use an in-memory map outside production only.
- [ ] **Step 4: Run the test again.** Expected: PASS.
- [ ] **Step 5: Commit** "Add private storage for Biribi parcels".

### Task 3: Phase 2.5 and the pull endpoint

**Files:**

- Create: `src/biribiLockers.ts`, `src/biribiMisdeliveries.ts`, `public/biribi-lockers.html` (minimal titled page; Task 5 fills it in)
- Modify: `db.ts`, `server.ts` (mount router; `mltkFiles`), `src/phaseAccess.ts` (export `isAdminRequest`)
- Test: `__tests__/biribiLockers.test.ts`; update phase counts in existing tests if they fail

**Interfaces:**

- Consumes: `parseAddress`, `findActiveParcel`, `recordOpen`.
- Produces: phase `phase2_5`; `regionForHub(hub: number): 'everywhere' | 'there' | 'village' | 'dead'`; `misdeliveryFor(address: BiribiAddress): string`; and `POST /api/biribi/pull` with `{ hub, door }`:

| Case                       | Status | Body                                                |
| -------------------------- | ------ | --------------------------------------------------- |
| Active parcel              | 200    | `{ status: 'parcel', region, sender, title, text }` |
| No parcel, or switched off | 200    | `{ status: 'misdelivery', region, text }`           |
| Bad address                | 400    | `{ status: 'invalid' }`                             |
| Page held back, not admin  | 403    | `{ status: 'closed' }`                              |
| Over 20 pulls              | 429    | `{ status: 'jammed' }`                              |
| Storage failure            | 503    | `{ status: 'network_down' }`                        |

- [ ] **Step 1: Write failing tests** for every row above, plus: region edges 200/201, 300/301, 352/353; hub `'007'` opens hub 7's parcel; switched-off and absent parcels at the same address give identical bodies; an address always gives the same misdelivery; an open adds one to the count, but an admin preview adds none; a failed count still returns the parcel; the page returns 403 in `phase2` and 200 in `phase2_5`; the wheel stays open in `phase2_5`.
- [ ] **Step 2: Run** `npx jest __tests__/biribiLockers.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Hold `biribi-lockers.html` back in all four existing phases. Add `phase2_5`, "Phase 2.5: Biribi Network", with all Phase 2 modules plus the lockers and nothing held back. Add a dashboard tile: id `PORTAL: BIRIBI`, title `Biribi Parcel Network`, locked, prompt `DELIVERY SLOT PENDING`. Pick a misdelivery by a fixed calculation from the address, using this copy:

| Region       | Misdeliveries                                                           |
| ------------ | ----------------------------------------------------------------------- |
| `everywhere` | One stapler, addressed to a department that was abolished this morning. |
|              | A satisfaction survey. It has already been completed on your behalf.    |
|              | Somebody else's lanyard. You are now expected at their two o'clock.     |
|              | An empty box, itemised and signed for in triplicate.                    |
| `there`      | A steel-toed boot, at 60mph. The crowd had it down as a hat.            |
|              | Half a sandwich. The crowd wants to know which half.                    |
|              | Somebody else's bin bag. It gets a round of applause.                   |
|              | A single boxing glove. Its owner is behind you.                         |
| `village`    | Your neighbour's slippers. Your neighbour has already been told.        |
|              | A casserole dish with a note: "We noticed you were out until nine."     |
|              | Net curtains, slightly used. They are still warm.                       |
|              | A parish newsletter. You are on page two.                               |
| `dead`       | Gravel. Rather a lot of it, and quickly.                                |
|              | A parcel addressed to this locker, from this locker.                    |
|              | A rusted door handle. The door it belongs to is now open somewhere.     |
|              | Nothing. Something inside pulls the door shut again.                    |

- [ ] **Step 4: Run the full suite.** Expected: PASS.
- [ ] **Step 5: Commit** "Add the Biribi pull endpoint and Phase 2.5".

### Task 4: Admin parcel manager

**Files:**

- Modify: `src/routes/admin.ts`, `public/admin/index.html`
- Test: `__tests__/adminBiribi.test.ts`

**Interfaces:**

- Consumes: Task 2's functions.
- Produces: `GET` and `POST /api/admin/biribi-parcels`; `PUT` and `DELETE /api/admin/biribi-parcels/:id`. All use `adminAuth`.

- [ ] **Step 1: Write failing tests:** no session gives 401 on all four; a write without the CSRF token is refused; a valid create gives 201 and appears in the list with `opens: 0`; invalid gives 400; `'taken'` and `'full'` give 409 with distinct messages; a missing id gives 404; storage failure gives 503. Audit entries hold the id only, never the title or text.
- [ ] **Step 2: Run** `npx jest __tests__/adminBiribi.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the endpoints, then the "BIRIBI PARCELS" section:** a table (hub, door, sender, title, on/off, opens, actions) and one labelled form used for both add and edit, with a door dropdown. Delete asks for confirmation. Build rows with `textContent`. Load it in `loadDashboardData`.
- [ ] **Step 4: Run the test again.** Expected: PASS.
- [ ] **Step 5: Commit** "Add a Biribi parcel manager to the admin panel".

### Task 5: The locker page

**Files:**

- Create: `public/biribi_lockers_utils.js`
- Modify: `public/biribi-lockers.html`, `scripts/generate-notebook-sources.ts` (add the page to `SOURCE_PAGES`)
- Test: `biribi_lockers_utils.test.js`

**Interfaces:**

- Consumes: Task 3's endpoint.
- Produces: `regionForHub(hub)` and `setupBiribiLockers(options?: { spinMs?: number })`, using the repo's UMD-style export.

- [ ] **Step 1: Write failing jsdom tests:** 38 door buttons with labels such as `Door 00, green, vault` and `aria-pressed`; roulette colours follow the spec's alternating red and black; the lever is disabled until the hub is 1-380 and a door is chosen; two fast pulls send one request; parcel text `<b>hi</b>\nthere` shows literally with its line break and creates no `<b>`; each response status shows its own message; a failed `fetch` shows the network-down message; the result is announced and takes focus; reduced motion skips the lights; the hub region sets `data-region` on the page.
- [ ] **Step 2: Run** `npx jest biribi_lockers_utils.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the spec's layout: 00 across the top, 0 down the left, three rows of twelve that stay usable at 375px wide, and the Croupier console below. Animate with `requestAnimationFrame`. Add visible focus styles and `<meta name="robots" content="noindex" />`. Messages:
  - closed: `THIS HUB HAS NOT BEEN COMMISSIONED. PLEASE DO NOT QUEUE.`
  - jammed: `LEVER JAMMED. THE CROUPIER ASKS THAT YOU STEP BACK FOR A WHILE.`
  - network down: `NETWORK DOWN. YOUR PARCEL IS PROBABLY FINE. TRY AGAIN SHORTLY.`
  - invalid: `NO SUCH ADDRESS. HUBS RUN FROM 1 TO 380.`
- [ ] **Step 4: Run the full suite.** Expected: PASS.
- [ ] **Step 5: Commit** "Build the Biribi locker page".

### Task 6: Try it for real and document it

**Files:**

- Modify: `CLAUDE.md` (page list, phase notes, "never commit parcel addresses")

- [ ] **Step 1: Run the site locally** and use a browser to add a fake parcel, set Phase 2.5, open the parcel, try a wrong door, then switch the parcel off and see a misdelivery. Repeat the pull by keyboard only.
- [ ] **Step 2: Check screenshots** at 1280px and 375px in all four regions: no overflow, readable text, no console errors.
- [ ] **Step 3: Update `CLAUDE.md`**, then run the tests, typecheck, lint, `pnpm run build` and `node scripts/repo-hygiene.js`. Expected: all pass, with no new hygiene findings.
- [ ] **Step 4: Commit** "Document the Biribi lockers" and push the working branch.
