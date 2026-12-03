# Check Digit Lab — Field Guide

One file to answer two questions:

1. **"What is my website actually doing, page by page?"** — how to open it, what each screen proves, and how to watch the browser and the server while it happens.
2. **"What is a schema, and what are all these words?"** — the vocabulary you need to read your own code and answer questions about it.

Read §1–§3 once, keep §5 and §8 open while you demo.

---

## Contents

- [1. The map: what runs where](#1-the-map-what-runs-where)
- [2. Start it and confirm it is alive](#2-start-it-and-confirm-it-is-alive)
- [3. Page by page — what to look at and what proves it works](#3-page-by-page--what-to-look-at-and-what-proves-it-works)
- [4. How to watch the app think (DevTools for beginners)](#4-how-to-watch-the-app-think-devtools-for-beginners)
- [5. A 12-point self-test](#5-a-12-point-self-test)
- [6. File map — where to change what](#6-file-map--where-to-change-what)
- [7. Schema, and the vocabulary of data](#7-schema-and-the-vocabulary-of-data)
- [8. Glossary](#8-glossary)
- [9. What is real and what is mocked (say this honestly)](#9-what-is-real-and-what-is-mocked-say-this-honestly)
- [10. What to learn next](#10-what-to-learn-next)

---

## 1. The map: what runs where

Your "website" is **two programs** running on your laptop at the same time, plus one website on the internet.

```
   YOUR BROWSER                          YOUR LAPTOP                          THE INTERNET
┌──────────────────┐        ┌──────────────────────────────┐        ┌─────────────────────┐
│  localhost:3000  │  HTTP  │  Vite dev server  (port 3000)│        │  randomapi.dev      │
│                  │ ─────► │  serves React + CSS          │        │  fake cards and     │
│  React app       │        │  and forwards /api/* ──┐     │        │  fake products       │
│  (nav, math)     │        └────────────────────────┼─────┘        └──────────▲──────────┘
│                  │                                 │                         │
│                  │        ┌────────────────────────▼─────┐                   │
│                  │ ─────► │  Hono API      (port 8787)   │ ──── fetch ───────┘
└──────────────────┘        │  health, products, cards,    │
                            │  barcodes, scan              │  (with a 5-minute cache)
                            └──────────────────────────────┘
```

| Piece | Port | Entry file | What it does |
|---|---|---|---|
| Frontend (React + TypeScript) | **3000** | `index.html` → `src/main.tsx` → `src/App.tsx` | All four sections, all the arithmetic, the barcode drawing, the tables |
| Backend (Hono on Node) | **8787** | `server.ts` → `src/api/app.ts` | Six JSON endpoints; proxies randomapi.dev and re-validates every record |
| Mock upstream | — | randomapi.dev | Returns fictional visa card numbers and electronics products |
| Deploy entry (unused locally) | — | `worker.ts` | The same Hono app wrapped as a Cloudflare Worker `fetch` handler, for hosting later |

**One command starts both.** `npm run dev` runs two processes side by side (`concurrently`) and prints two coloured logs, one prefixed `api`, one `web`.

### The four sections are not four pages

This is the single most important thing to understand about this app: **there is one page.** Every URL points at the same document (`/`); only the part after the `#` changes. That hash is React state:

```tsx
// src/App.tsx
const [tab, setTab] = useState<TabId>(sectionFromHash);   // 'validate' | 'typos' | 'board' | 'api'

useEffect(() => {                                  // back, forward, pasted links
  const sync = () => setTab(sectionFromHash);
  window.addEventListener('hashchange', sync);
  return () => window.removeEventListener('hashchange', sync);
}, []);

goToSection('typos');   // sets state and location.hash together
```

Consequences worth knowing before someone asks you:

- Every section is linkable: `/#validate`, `/#typos`, `/#board`, `/#api`. Reload the page or paste the link and you land in that same view.
- Clicking a nav item **does not reload the page**. It changes the hash and pushes a history entry, so the browser's back button walks between sections.
- Because only the active section is mounted, switching sections **unmounts** the others. Results are cached in module scope (`src/sim/batch.ts`, `src/sim/mutations.ts`, `useApi`), so coming back paints the last data instantly and revalidates behind it — no recompute, no spinner flash.

---

## 2. Start it and confirm it is alive

```bash
npm install          # once, after cloning or restoring the workspace
npm run dev          # starts API :8787 and web :3000 together
```

What "working" looks like:

```
[api] api listening on http://127.0.0.1:8787
[web]   VITE v6.x  ready in 300 ms
[web]   ➜  Local:   http://localhost:3000/
```

Then check the two halves separately — this is how you tell *which* half is broken:

```bash
curl -s http://localhost:8787/api/health | head -c 300   # the API alone
curl -s http://localhost:3000/api/health | head -c 300   # through the dev server's proxy
curl -sI http://localhost:3000/ | head -1                # the page itself (expect 200)
```

Both `/api/health` calls must return the same JSON. If the first works and the second fails, your **proxy** is the problem (`vite.config.ts`), not the API.

Other commands:

| Command | What it does | When to use |
|---|---|---|
| `npm run dev` | API + Vite with hot reload | normal development |
| `npm run dev:api` | only the API | debugging the backend |
| `npm run dev:web` | only the frontend | frontend-only work |
| `npm run typecheck` | `tsc --noEmit` — checks types, emits nothing | before every commit |
| `npm run build` | typecheck, then bundle to `dist/` | before deploying |
| `npm run preview` | serve the built `dist/` + API on 3000 | testing the real build |

**Stop it:** `Ctrl+C` in the terminal that ran it. If a port is stuck:

```bash
ss -ltnp | grep ':3000'      # find the PID listening on 3000
kill <PID>                   # never pkill -f "vite": it can match your own shell
```

---

## 3. Page by page — what to look at and what proves it works

There is one page (`http://localhost:3000/`) and four screens behind the floating nav, each with its own hash: `/#validate`, `/#typos`, `/#board`, `/#api`. For each screen: what you see, what to type, what must happen, and which file is responsible.

### 3.1 The frame (visible on every section)

| Element | What it means | Source |
|---|---|---|
| `Check Digit Lab` + bars logo, floating top-left | brand | `src/App.tsx` |
| Floating pill, top centre: `Validate · Typo lab · Evidence board · Mock API` | navigation; the active section is highlighted | `src/components/SectionNav.tsx` |
| Sun / moon button, floating top-right | switches the dark and light palettes; the choice is remembered | `src/lib/theme.ts` |
| `MOCK API LIVE` pill, green dot | the API answered `/api/health` | `useApi<HealthResponse>('/api/health')` |

There is no sidebar and no full-width top bar: those three pieces float over the page and the pill is the only navigation. It also animates differently per theme, which is worth showing off:

- **Dark** — the pill rests as a 44px circle showing the barcode mark. Hover, focus or click it and it grows into the four links, which slide in one after another; click again to pin it open. On a phone it is simply the four links in a bottom pill.
- **Light** — the pill is always open and text-only. Hover a link and every letter leaves upward while a twin arrives from below in random order, each letter on its own delay (`SwapWord` in `SectionNav.tsx`; plain CSS transitions, no animation library).

The pill has three states: `connecting` (request in flight), `mock api live` (200 OK), `api offline` (the fetch failed). **Try it:** stop the API process, refresh — the pill turns red and says `api offline`, yet Validate, Typo lab and Evidence board still work perfectly. That is the architecture in one gesture: the maths is local, the data is not.

- **Motion** — the content moves too, and only to say something. Panels and lists arrive in reading order (`--i * 45ms`), rates and totals count up once, the typo-lab bars grow from zero, and the verdict stamps in with a ring pulse — plus fourteen particles when a number is accepted, a shake when it is rejected. Typing stays deliberately still: only the digit you changed animates, and a burst fires per acceptance, never per keystroke. The active nav pill is its own measured element (`SectionNav.tsx`), so it slides between tabs without dragging its label through a scale. Primitives live in `src/lib/motion.tsx`; `prefers-reduced-motion: reduce` removes every one of them.
- **Light theme is paper** — the dark theme is an instrument panel, the light one is a printed sheet: a 22px dot grid drifts slowly behind the page, a warm corner light breathes, cards get layered paper shadows, digit cells go white and the active tab gets a lime gradient. Same tokens, re-mapped — no second stylesheet.

### 3.2 Section 1 — Validate (`/#validate`, the default)

**What you are looking at.** Step 01 the number, Step 02 the verdict, Step 03 the arithmetic, plus the symbol preview, the rule card and "same digits, every engine".

**Two ways to use it.** The toggle beside `SPECIMEN` decides what your digits mean:

- **check it** (default) — the last digit is the check digit, and it is compared with the one the other digits demand.
- **find digit** — every digit you type is data, and the lab shows the last digit to append for each engine that accepts one more digit. `Use this number` puts the finished number back into check mode.

The field never disappears: clear it and you get an empty verdict panel, not an empty page.

**Try these, in this order** (this is also your demo script):

| Type this | You must see | Why it matters |
|---|---|---|
| `4006381333931` | **ACCEPTED**, `EAN-13`, check as typed `1`, demanded `1`, body length `12`, table `sum 89`, `+ check 1`, `total 90`, `90 mod 10 = 0` | the whole product on one screen |
| `4006381333932` | **REJECTED** — "EAN-13 expects `1`" | one wrong digit, caught |
| `4006831333931` | **ACCEPTED** ← do not skip this | the 3/8 swap that mod 10 cannot see: sum 79, still a multiple of 10 |
| `4242424242424242` | **ACCEPTED**, Luhn, and only one scheme chip — 16 digits fit nothing else | a card number, same idea |
| `4242424242424241` | **REJECTED** | Luhn |
| `0306406152` | **ACCEPTED**, ISBN-10 (mod 11) | a different modulus |
| `080442957X` | **ACCEPTED**, check digit is `X` = 10 | not every check digit is a number |
| `8181876292` | **ACCEPTED**, Verhoeff | catches what mod 10 misses |
| `8556585052` | **ACCEPTED**, Damm | same family |
| `9780306406157` | **ACCEPTED**, ISBN-13 | prefix 978 decides the scheme |
| `5901234123457` | **ACCEPTED**, EAN-13 | valid arithmetic, unknown product |
| `424242424242424` with **find digit** | **APPEND 2**, badge `16-digit number`, hint `4242424242424242 is the number these digits justify` | you only have the first 15 digits of a card |
| `400638133393` with **find digit** | **APPEND 1**, chips `EAN-13` / `Luhn` / `ISBN-13` | three rules, three answers, one body |

**Things to point at:**

- **The digit strip** highlights the check digit in lime and numbers every position underneath — that is the "which digit is the extra one" idea made visible. In find-digit mode the slot is a dashed `?` and the legend reads `check digit to find`.
- **The arithmetic table** has one row per body digit with its weight, and the proof underneath sums exactly those rows. Row 5 is `3 ×1 = 3`; check that the column adds to 89.
- **"One body, three answers"**: the same 12 digits fed to EAN-13 (+1), ISBN-13 (+1) and Luhn (+2). The check digit is an opinion of the rule, not a fact about the number. The badge `IN USE` shows which one is currently applied.
- **The rule card** states the modulus, the accepted formats and a canonical example, and carries the honest caveat about 88.9% adjacent swaps.

**Under the hood.** No network at all. `normalise()` strips spaces and dashes, `candidatesFor()` in `src/schemes/registry.ts` returns every scheme whose length and prefix fit, ranked by format likelihood, and `src/views/ValidateView.tsx` renders the first candidate's `compute()` result. Typing is instant because nothing is awaited.

### 3.3 Section 2 — Typo lab (`/#typos`)

**What you are looking at.** One specimen, six mistake families, four counters, a per-family breakdown, and the list of mistakes the scheme *cannot* see.

**Try this.**

1. Leave the default specimen (`4006381333931`). Read the counters: **188 variants tested, 175 caught, 13 slipped through, 93.1%**.
2. Read "Where the rule holds": one wrong digit `117/117` (100%), neighbours swapped `8/9` (88.9%), digits swapped over one `0/9` (0.0%), twin error `24/27` (88.9%), digit dropped `13/13`, digit doubled `13/13`.
3. Turn off **Digit dropped** — every counter recalculates. The chips are multi-select, so you can isolate a single family.
4. Scroll the right-hand list: 13 rows, each showing `38 → 83 at 5–6` and the mutated code `4006831333931`, tagged `SLIPPED THROUGH`. Click one to open it in Validate with the arithmetic.
5. Click **Run the batch** — 1,000 simulated typists, seeded, so the result is identical every time you run it. That reproducibility is the point: "the same seed always produces the same run".

**Under the hood.** `src/sim/mutations.ts` builds the variants (it knows each scheme's accepted lengths, so "digit dropped" is only a guaranteed catch for fixed-length formats); `src/sim/batch.ts` sweeps them and counts. All of it runs in your browser — watch the Network tab while switching chips: **zero requests**. Judges find that convincing.

**The wording that matters.** For fixed-length formats a dropped digit is rejected immediately. For card schemes (12–19 digits) a shortened number is still checked and can pass — that is why the Luhn row shows `12/16`, not `16/16`. The old copy claimed every dropped digit was caught; it is now accurate, and the per-family note says so.

### 3.4 Section 3 — Evidence board (`/#board`)

**What you are looking at.** Twelve schemes × four mistake families + overall, as a colour-coded table; then a detection matrix (twelve schemes × all six mistake families on one documented specimen each), three lessons, the limits of the whole idea, and a method panel that says how every number was produced.

**Try this.**

1. Defaults: `8` samples, seed `42`. Read EAN-13's row: `100.0%`, `86.7%`, `0.0%`, `88.9%`, overall `91.9%`.
2. Compare ISBN-10: its "digits swapped over one" is **100.0%** where every GS1/Luhn row is **0.0%**. That contrast is the argument for weighted schemes.
3. Verhoeff `99.2%`, Damm `99.1%` — near-perfect, which is exactly why they exist.
4. Click **New seed** — every number moves, because the samples are freshly generated. Click a row's **use** button to load that scheme into Validate.
5. On a narrow window the table scrolls sideways; the scheme column stays pinned.

**Colour legend** (verified against the rendered cells): ≥ 99.5% green, 95–99.5% dimmer green, 85–95% amber, below 85% red. The colour is a class computed from the value, not a hand-painted cell.

**Under the hood.** `computeBoard()` sweeps valid codes digit by digit for each scheme, in your tab, on demand — nothing is precomputed or copied from a paper. The header text says so, and it is true: change the seed and the table changes.

### 3.5 Section 4 — Mock API (`/#api`)

**What you are looking at.** Endpoint list, the latest response (status, round-trip time, source chip, pretty JSON), request history, then the loaded catalogue and cards.

**Try this.**

1. Read the response panel: `GET /api/cards?brand=visa&count=5&seed=42` → `200`, a time in ms, and `SERVED FROM CACHE` (the API caches upstream responses for 5 minutes).
2. Click **send** on `GET /api/health` — you get the scheme manifest: 12 engines with their accepted lengths.
3. Click **send** on `GET /api/barcodes/4006381333931` — valid code, product `null` (not in the catalogue). Try `GET /api/barcodes/7363853868351` — *Ultra-Slim Graphite Webcam*, INR 319.77.
4. Click **send** on `POST /api/scan` — the same arithmetic, but server-side: `accepted`, `scheme`, `expected`, `given`, `latencyMs`.
5. Scroll to the catalogue: five products with barcodes and prices, then five visa cards with Luhn/masked formatting. Click **load** on any row — it jumps to Validate with that number.

**Under the hood.** `src/views/ApiView.tsx` calls `requestJson()` from `src/lib/useApi.ts` and records `ms` from `performance.now()`. The API (`src/api/app.ts`) fetches randomapi.dev **server-side** (so the browser never talks to a third party), caches by URL for 5 minutes, re-validates every record with the same engines the UI uses, and falls back to bundled arrays if the upstream is down. The `meta.source` field (`live` / `cache` / `fallback`) is how the UI knows which chip to show — read it in the JSON itself.

### 3.6 The six endpoints, one line each

| Method | Path | Returns |
|---|---|---|
| GET | `/api/health` | `{ ok, service, version, schemes[], upstreams[], time }` |
| GET | `/api/products?category=&count=&currency=` | `{ data: ProductRecord[], meta }` |
| GET | `/api/cards?brand=&count=&seed=` | `{ data: CardRecord[], meta }` |
| GET | `/api/cards/:pan` | one card + its Luhn verdict |
| GET | `/api/barcodes/:code` | scheme verdict + matching product, or `null` |
| POST | `/api/scan` | `{ accepted, scheme, reason, expected, given, latencyMs, checkedAt }` |

---

## 4. How to watch the app think (DevTools for beginners)

Press **F12** (or right-click → Inspect). Five panels do 95% of the work.

### Network — "did the page ask the server for anything?"

1. Open the Network tab, tick **Fetch/XHR** (otherwise you drown in images and CSS).
2. Reload. You should see exactly **one** request: `health`.
3. Click it: **Headers** (method, full URL, status 200), **Preview/Response** (the JSON), **Timing** (how long).
4. Now click each tab and watch: Validate, Typo lab, Evidence board add **nothing**. Mock API adds `products` and `cards`. That contrast is the architecture.

Reading a request like a developer:

| Column | What to look for |
|---|---|
| Status | `200` OK · `404` wrong path · `500` server crashed · `(failed)` nothing listening / CORS / network down |
| Name | the path, e.g. `cards?brand=visa&count=5&seed=42` |
| Type | `fetch` (XHR) for JSON, `document` for the HTML page |
| Time | the ms number, same one the UI prints |

Right-click a request → **Copy → Copy as cURL** to replay it in a terminal; that is how you prove an endpoint works without the UI.

### Console — "what did the code say, and can I poke it?"

Errors from React appear here first. You can also run code in the page:

```js
await fetch('/api/health').then(r => r.json())        // the same call the app makes
document.querySelectorAll('.nav__link').length        // 4
document.querySelector('.nav').className               // 'nav nav--dark is-open' — theme and open state
localStorage.getItem('cdl-theme')                      // 'dark' or 'light' — the only thing this app stores
```

A one-line debugging trick used all over this codebase: `console.log` the input and the computed value, then remove it. If you add one to `src/schemes/gs1.ts`, the browser re-renders instantly (hot reload) and prints on every keystroke.

### Elements — "which element is this?"

Click the arrow icon (top-left of the panel), then hover a piece of the page: the DOM node highlights. Useful for layout bugs: select the element, look at the **Computed** styles and the box model, and check whether a parent has `overflow: hidden` clipping it.

### Application — "what is stored?"

Nothing here: no cookies, no localStorage, no IndexedDB. Refresh and all state resets. That is a deliberate limitation of this demo, not a bug — say it before a judge finds it.

### React DevTools (optional, worth 2 minutes)

Install the "React Developer Tools" extension, open the **Components** tab, select `App`, and you can watch `raw`, `tab`, `code` change as you type. This is how React developers see "state".

### Server-side eyes

The API is a normal Node process: everything it logs appears in the `api` lines of the terminal that ran `npm run dev`, or in `api.log` if you redirected it. When something looks empty on screen, check the server log first — a failed upstream fetch shows up there as a warning while the UI silently shows fallback data.

### Triage ladder (use this order every time)

1. **Blank page?** Console tab — a red error names the file and line.
2. **Page fine, data missing?** Network tab — was there a request? What status?
3. **Request 404?** Compare the path with `src/api/app.ts`. Typos in routes are the most common backend bug.
4. **Request 200 but UI empty?** Log the parsed JSON in the Console; then check the component's `data &&` guard.
5. **Pill says `api offline`?** `curl localhost:8787/api/health`. If that fails, the API process is not running.
6. **Works locally, breaks on a preview URL?** Look at the proxy and `allowedHosts` in `vite.config.ts`.

---

## 5. A 12-point self-test

Run this before any demo. Each line has an observable answer; if one fails you know exactly where to look.

| # | Do this | Expect |
|---|---|---|
| 1 | `curl -s localhost:8787/api/health` | JSON with `"ok": true` and 12 schemes |
| 2 | Type `4006381333931` | ACCEPTED · `sum 89` · `total 90` · `PASSES` |
| 3 | Type `4006381333932` | REJECTED · expects `1` · yours is `2` |
| 4 | Type `4006831333931` | **ACCEPTED** (the blind spot; sum 79) |
| 5 | Type `4242424242424241` | REJECTED by Luhn |
| 6 | Type `080442957X` | ACCEPTED, ISBN-10, check digit `X` |
| 7 | Typo lab, default specimen | 188 / 175 / 13 / 93.1% |
| 8 | Typo lab, turn off "Digit dropped" | counters change; no network request |
| 9 | Board, seed 42 | EAN-13 overall 91.9%, jump 0.0%; ISBN-10 jump 100% |
| 10 | Board → New seed | every percentage changes |
| 11 | Mock API → send `GET /api/barcodes/7363853868351` | product *Ultra-Slim Graphite Webcam*, INR 319.77 |
| 12 | Stop the API, reload | pill `api offline`; first three tabs still fully functional |

Optional proof that validation is arithmetic, not lookup:

```bash
curl -s -X POST localhost:8787/api/scan \
  -H 'content-type: application/json' \
  -d '{"code":"4111111111111111"}'
# → accepted: true, scheme: luhn — a number the mock API never returned
```

---

## 6. File map — where to change what

| You want to change… | Edit |
|---|---|
| Section names, order, which view renders | `src/App.tsx` (`SECTIONS`), `src/components/SectionNav.tsx` |
| The default specimen | the `readHash()` fallback in `src/App.tsx` |
| Camera scanning, its failure sentences and teardown | `src/lib/scanner.ts` (the state machine), `src/components/ScanButton.tsx` (dialog only) |
| How a scheme computes its check digit | `src/schemes/*.ts` (`gs1.ts`, `extras.ts`, `luhn.ts`, `isbn10.ts`, `verhoeff.ts`, `damm.ts`) |
| What a shareable link carries | `src/lib/urlState.ts` (section, specimen, scheme, seed) |
| Where the sweeps and the matrix are computed | `src/sim/*.ts` (`mutations.ts`, `batch.ts`, `matrix.ts`, `specimens.ts`) |
| Which scheme wins when two fit | `src/schemes/registry.ts` (`candidatesFor`, ranking) |
| The Validate screen's layout | `src/views/ValidateView.tsx` |
| Mistake families / their copy | `src/sim/mutations.ts` |
| Counters, sweeps, batch, board numbers | `src/sim/batch.ts` |
| Board table and lessons | `src/views/BoardView.tsx` |
| API endpoints, cache, upstream calls | `src/api/app.ts` |
| Response shapes (the contract) | `src/api/types.ts` |
| Fetching and loading/error state | `src/lib/useApi.ts` |
| Any visual style | `src/styles.css` |
| Ports, proxy, build target | `vite.config.ts` |
| Node server that hosts the API | `server.ts` |
| Cloudflare Worker entry | `worker.ts` |

Rule of thumb: **views compose, components render, schemes compute, sim measures, api answers, lib talks to the network.** If a change feels like it belongs in two places, it belongs in `src/lib` or `src/schemes`.

---

## 7. Schema, and the vocabulary of data

### 7.1 The one-sentence definition

> A **schema** is a written description of the shape of your data: which fields exist, what type each one is, which are required, and what rules connect them.

That is all. "Schema" is not a database word, a React word, or a JSON word — it is the general idea of *describing data before you use it*. You meet it in four forms.

### 7.2 The four schemas you will actually see

| Kind | Where it lives | Checked when | Example |
|---|---|---|---|
| **TypeScript type** | `src/api/types.ts` | while you code (`tsc`) | `pan: string` |
| **API contract** | the same file, plus the route handlers | at the boundary, by convention | a `ListResponse<CardRecord>` body |
| **JSON Schema** | a JSON/YAML document | by a validator, at runtime | OpenAPI request bodies |
| **Database schema** | SQL DDL / an ORM model | when the DB is created or migrated | `CREATE TABLE cards (...)` |

They describe the same reality at different layers. A column named `pan TEXT NOT NULL` and a field named `pan: string` are the same fact in two languages.

### 7.3 This project's schema

The app has **no database**. So its schema is the TypeScript interfaces in `src/api/types.ts`, which double as the API contract — the same file is imported by the React views and by the server:

```ts
export interface CardRecord {
  id: string;          // stable id, e.g. "card-0-3630"
  pan: string;         // 16 digits, fictional
  brand: string;       // "visa"
  brandLabel: string;  // "VISA"
  holder: string;
  expMonth: number;
  expYear: number;
  cvv: string;
  luhnValid: boolean;  // computed server-side with the same engine as the UI
  lengthOk: boolean;
}

export type Source = 'live' | 'cache' | 'fallback';

export interface ListMeta {
  source: Source;         // which of the three paths produced this data
  upstream: string;       // the URL that was called
  upstreamStatus: number;
  ms: number;
  fetchedAt: string;      // ISO timestamp
  note: string;
}

export interface ListResponse<T> {
  data: T[];
  meta: ListMeta;
}
```

Read those four ideas slowly — they are most of "knowing TypeScript":

- `interface` = a named object shape. `CardRecord` describes one card.
- `string`, `number`, `boolean` = **primitive** types; `string | null` = "text, or nothing".
- `'live' | 'cache' | 'fallback'` = a **union** of exact values. Typing `'lvie'` is a compile error, not a runtime surprise.
- `<T>` = a **generic**: `ListResponse<CardRecord>` and `ListResponse<ProductRecord>` share one definition.

**The catch you must be able to explain:** TypeScript types are **erased at runtime**. They vanish when the code is compiled, so a malicious or buggy client can still send `{ "code": 12345 }`. That is why the server validates the body by hand in `POST /api/scan` and returns `400` with a reason. Types document intent; validation enforces it.

### 7.4 What a database schema would look like here

If you added persistence tomorrow (say D1 on Cloudflare, or Postgres), the schema would be SQL:

```sql
CREATE TABLE scans (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  code         TEXT    NOT NULL,
  scheme_id    TEXT    NOT NULL,
  accepted     INTEGER NOT NULL CHECK (accepted IN (0, 1)),
  reason       TEXT    NOT NULL,
  expected     TEXT,
  given        TEXT,
  created_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX scans_created_at ON scans (created_at DESC);
```

The words in that block, in plain English:

| Term | Meaning |
|---|---|
| `CREATE TABLE` | the schema statement: "make a table with these columns" |
| `PRIMARY KEY` | the column that uniquely identifies a row; the database refuses duplicates |
| `AUTOINCREMENT` | the DB fills it for you: 1, 2, 3… |
| `NOT NULL` | the column must always have a value |
| `CHECK (...)` | a rule the DB itself enforces, so bad data cannot be stored |
| `DEFAULT` | value used when you insert without specifying it |
| `TEXT` / `INTEGER` | column types (SQL has far fewer than TypeScript) |
| `INDEX` | a lookup structure that makes `ORDER BY created_at` fast |
| `FOREIGN KEY` | a column pointing at another table's primary key (`scheme_id` → `schemes.id`) |
| `migration` | a versioned script that changes a schema that already has data |
| `seed` | sample rows loaded so the app is not empty (this project's seeds are the fallback arrays instead) |

**A schema is a contract with the future.** Once rows exist, renaming a column breaks every query, so you change schemas by adding migrations, not by editing history.

### 7.5 Schema vs validation vs types, in one example

You will hear these three used interchangeably. They are not:

```
types      → "what shape do I expect?"        compile time, free, erased
validation → "what shape did I actually get?"  runtime, required at boundaries
schema     → "what shape is allowed?"          the written rule both should follow
```

In Node, that "schema used at runtime" is usually a library like Zod or Valibot; in Python, Pydantic. This project skips the library and hand-checks, which is fine at six endpoints and worth saying out loud: *"I validate at the boundary by hand; at scale I would use Zod so the type and the runtime check come from one definition."*

---

## 8. Glossary

Grouped so you can find a word by the situation you met it in. One line each, no fluff.

### A. Web fundamentals

| Term | Meaning |
|---|---|
| **Client** | the program the user runs — here, the browser tab |
| **Server** | the program that answers requests — here, the Hono API on 8787 |
| **HTTP** | the request/response protocol that connects them |
| **Request / Response** | "please give me X" / "here is X, status 200" |
| **URL** | address: protocol + host + port + path + query (`?brand=visa&count=5`) |
| **Path** | the part after the host: `/api/cards` |
| **Query string** | the `key=value&key=value` part, used for filters and paging |
| **Method** | GET reads, POST sends data / performs an action |
| **Status code** | 2xx worked, 4xx you sent something wrong, 5xx the server broke |
| **Header** | metadata attached to a request or response (`content-type: application/json`) |
| **JSON** | the text format for structured data: objects `{}`, arrays `[]`, strings, numbers, `true/false/null` |
| **Payload / body** | the JSON sent with a POST, or returned in a response |
| **Endpoint** | one URL + method a server exposes: `GET /api/health` |
| **API** | the whole set of endpoints and their contract |
| **REST** | a style of API design: nouns as URLs, methods as verbs |
| **CORS** | the browser rule that blocks cross-origin fetches unless the server opts in |
| **Origin** | protocol + host + port; `localhost:3000` and `localhost:8787` are *different* origins |
| **Proxy** | a local forwarder: Vite sends `/api/*` to 8787 so the browser only ever sees one origin |
| **Port** | a number that picks one program on a machine (3000, 8787) |
| **localhost / 127.0.0.1** | this machine, not the internet |
| **localhost vs 0.0.0.0** | `0.0.0.0` listens on all interfaces, so a preview URL can reach it |
| **Round trip** | request out, response back; the `ms` number in the UI |
| **Latency** | time taken; server time + network time |
| **Cache** | a stored copy reused to avoid work; this API keeps responses for 5 minutes |
| **TTL** | time-to-live: how long a cache entry is allowed to be used |
| **Rate limit** | a cap on requests per time window, to protect a service |
| **Idempotent** | doing it twice has the same effect as once (GET is; "add one" is not) |
| **Mock** | imitation data or service, used instead of the real thing |
| **Stub / fixture** | a fake answer / a fixed sample record used in tests |
| **Webhook** | a request *your* server receives when something happens elsewhere |
| **poll / long-poll / SSE / WebSocket** | ways to get updates after the first response (this app uses none) |

### B. Frontend / React

| Term | Meaning |
|---|---|
| **DOM** | the tree of elements the browser renders; React writes to it |
| **Component** | a function returning JSX: `<ValidateView />` |
| **JSX / TSX** | HTML-looking syntax inside TypeScript; `.tsx` is TypeScript + JSX |
| **Props** | inputs passed down to a component (`code`, `scheme`, `onLoad`) |
| **State** | values a component owns and can change (`useState`) |
| **Hook** | a function starting with `use` that adds behaviour to a component |
| **`useState`** | remembers a value between renders; setting it re-renders |
| **`useEffect`** | runs side effects (fetch, timers) after render; the dependency array decides when |
| **`useMemo`** | caches an expensive calculation until its inputs change |
| **`useCallback`** | keeps a function identity stable between renders |
| **`useRef`** | a mutable box that does not trigger re-render (used to hold an AbortController) |
| **Render** | React calling your component to produce DOM |
| **Re-render** | running it again because state or props changed |
| **Mount / unmount** | a component appearing / disappearing (why the API tab refetches) |
| **Conditional render** | `{tab === 'api' && <ApiView />}` — false renders nothing |
| **List rendering** | `items.map(x => <Row key={x.id} />)`; `key` must be stable |
| **Controlled input** | an input whose value comes from state (`raw` / `onRawChange`) |
| **Lifting state up** | moving state to a parent so siblings can share it (`App` owns `raw`) |
| **SPA** | single-page app: one HTML file, JS swaps the view; this app is one |
| **Router** | library mapping URLs to views (not used here — tabs are state) |
| **SSR** | server-side rendering: HTML built on the server per request |
| **CSR** | client-side rendering: the browser builds the page |
| **Hydration** | attaching React to server-rendered HTML |
| **HMR** | hot module reload: save a file, the page updates without losing state |
| **Bundle** | the JS/CSS files produced by the build |
| **Layout shift / reflow** | the page rearranging; why fixed-size badges avoid jumpy UI |
| **Viewport** | the visible window; `390px` is a phone |
| **Responsive / breakpoint** | layouts that adapt at width thresholds (`@media (max-width: 700px)`) |
| **CSS variable / token** | a reusable value: `--accent: #c8f751` |
| **Overflow** | content larger than its box; `auto` scrolls, `hidden` clips |
| **Flex / Grid** | the two modern layout systems |
| **Accessibility (a11y)** | usable with keyboard and screen reader: `role="tab"`, `aria-selected`, labels |
| **Focus** | which element receives keyboard input |
| **Progressive enhancement** | works without JS where possible; not attempted here |

### C. Backend / Node

| Term | Meaning |
|---|---|
| **Node.js** | JavaScript outside the browser; runs `server.ts` |
| **Runtime** | the environment executing code (Node, the browser, a Worker) |
| **Hono** | the tiny web framework used for the six routes |
| **Route / handler** | `app.get('/api/health', (c) => ...)` — path plus function |
| **Context (`c`)** | Hono's per-request object: read params, set status, return JSON |
| **Middleware** | code that runs before/after handlers (logging, auth, CORS) |
| **`fetch`** | the built-in HTTP client; works in Node 18+ and the browser |
| **Environment variable** | configuration from outside the code (`PORT`, `VITE_ALLOWED_HOSTS`) |
| **`.env`** | a file of `KEY=value` lines, never committed |
| **Secret** | a credential that must never reach the browser |
| **Server-side proxy** | fetching a third party from your server so the browser never sees the key or the origin |
| **Upstream** | the external service you call (randomapi.dev) |
| **Fallback** | bundled data used when upstream fails, so the demo still works |
| **Error handling** | `try/catch` plus a status code plus a readable message |
| **Validation** | checking incoming data before using it |
| **Sanitisation** | cleaning data (escaping HTML, trimming, normalising digits) |
| **Logging** | writing what happened so you can debug it later |
| **Process** | one running program; `npm run dev` starts two |
| **`tsx` / `ts-node`** | runs TypeScript directly in Node, no build step |
| **Worker (Cloudflare)** | a serverless `fetch` handler; `worker.ts` is the deploy form of this API |

### D. Data & storage

| Term | Meaning |
|---|---|
| **Schema** | the description of data's shape and rules (see §7) |
| **Data model** | a schema plus the relationships between entities |
| **Field / property / column / key** | the same idea in JSON, TypeScript, SQL |
| **Type** | what kind of value a field holds |
| **Nullable / optional** | may be `null` / may be absent (`?` in TypeScript) |
| **Entity** | a thing you store rows about: a card, a product, a scan |
| **Record / row** | one instance of an entity |
| **Table / collection** | where rows live (SQL table, MongoDB collection) |
| **Primary key** | unique identifier of a row |
| **Foreign key** | a reference to another table's row |
| **Relation** | one-to-one, one-to-many, many-to-many |
| **Normalisation** | storing each fact once instead of duplicating it |
| **Index** | a structure that speeds up lookups on a column |
| **Constraint** | a rule the DB enforces (`NOT NULL`, `CHECK`, `UNIQUE`) |
| **Migration** | a versioned schema change |
| **Seed data** | starter rows for development or demos |
| **Query** | a request for data (`SELECT ... WHERE ...`) |
| **Transaction** | several writes that all succeed or all fail |
| **ORM / query builder** | library that maps code to SQL (Prisma, Drizzle, Kysely) |
| **SQLite / D1 / Postgres** | database engines; D1 is Cloudflare's SQLite |
| **NoSQL / document store** | schema-flexible storage (Firestore, Mongo) |
| **Serialisation** | turning objects into text (JSON) and back |
| **Persistence** | data surviving a restart — this demo has none |
| **Snapshot / backup** | a copy of data at a point in time |
| **PII** | personally identifiable information; why the card data here is fictional |

### E. Build, tooling, config

| Term | Meaning |
|---|---|
| **Package manager** | installs dependencies: npm, pnpm, yarn, bun |
| **`package.json`** | the manifest: name, scripts, dependencies |
| **Dependency** | a library you install (`react`, `hono`) |
| **`devDependency`** | tooling needed only while developing (`vite`, `typescript`) |
| **Lockfile** | `package-lock.json`: exact resolved versions; commit it, never hand-edit it |
| **`node_modules`** | installed code; regenerated by `npm install`, never committed |
| **Script** | a named command in `package.json` (`npm run build`) |
| **Vite** | dev server + bundler; instant reload in dev, optimised output in build |
| **Plugin** | an extension to the toolchain (`@vitejs/plugin-react`) |
| **TypeScript** | JavaScript plus types, checked by `tsc` |
| **`tsconfig.json`** | compiler options: target, strictness, includes |
| **Transpile / compile** | turning TS/JSX into plain JS |
| **Bundle / minify / tree-shake** | pack files together / shrink them / drop unused code |
| **Source map** | maps built code back to source for debugging |
| **Transitive dependency** | a dependency of your dependencies |
| **Monorepo** | several packages in one repository |
| **concurrently** | runs two npm scripts in one terminal (this project's `dev`) |
| **Lint / formatter** | rules for code quality / automatic formatting (ESLint, Prettier) — not configured here |

### F. Shipping & operations

| Term | Meaning |
|---|---|
| **Build** | the production output in `dist/` |
| **Deploy** | putting that output on a server the world can reach |
| **Hosting** | the service that serves it (Cloudflare, Vercel, Netlify) |
| **CDN** | servers worldwide caching your static files near users |
| **Domain / DNS** | the name people type / the system mapping it to a server |
| **HTTPS / TLS** | encrypted HTTP; required for anything real |
| **Environment** | dev / preview / production — separate data and secrets |
| **Preview** | a temporary deployment of a branch |
| **Rollback** | returning to the previous working deployment |
| **Uptime / health check** | is it running? `/api/health` exists for exactly that |
| **Observability** | logs, metrics, traces — knowing what production is doing |
| **Rate limit / quota** | caps that protect a service and your bill |
| **Cold start** | delay when a serverless function starts fresh |
| **Region** | where the servers physically run (matters for latency and data law) |

### G. Quality

| Term | Meaning |
|---|---|
| **Typecheck** | `tsc --noEmit`: types are consistent, nothing is emitted |
| **Unit test** | tests one function in isolation (e.g. a scheme's `compute`) |
| **Integration test** | tests pieces together (route handler + validation) |
| **End-to-end (E2E)** | drives a real browser: click, type, assert |
| **Snapshot test** | compares rendered output with a stored copy |
| **Regression** | a bug that used to be fixed and came back |
| **Given the numbers, verification** | "does this calculation actually produce 91.9%?" — measured, not claimed |
| **Code review** | another person reads the diff before merge |
| **CI** | automation that runs typecheck/tests on every push |
| **Determinism / seed** | same input, same output; `mulberry32` seeds make the sim reproducible |
| **Edge case** | unusual input that breaks naive code (`''`, `0000`, `X` as a digit) |
| **Technical debt** | a shortcut you are consciously taking ("no Zod yet") |

### H. Words people use loosely — pin them down

| Said | Usually means | In this project |
|---|---|---|
| "the API" | the endpoint set *or* the server | the Hono app in `src/api/app.ts` |
| "the backend" | server + database | the Node API only; there is no database |
| "schema" | types, or DB tables, or a validator | the interfaces in `src/api/types.ts` |
| "model" | data shape or an ML model | data shape |
| "state" | anything remembered | React state in `App` |
| "the mock" | fake server or fake data | a real server serving fake data |
| "validate" | check the form *or* check the number | here: check the check digit |
| "cache" | browser cache, CDN, or app cache | an in-memory `Map` with 5-minute TTL |
| "build" | the command *or* its output | `dist/` |
| "server" | hardware, process, or cloud region | one Node process |

---

## 9. What is real and what is mocked (say this honestly)

Being precise here is worth more than any feature you could add in the last hour.

**Real:**

- All twelve check-digit algorithms, implemented from their standards and verified against known vectors by `npm run verify`.
- Every percentage on the Evidence board and Typo lab: computed in your browser from real sweeps, reproducible from a seed.
- The API: real HTTP, real routing, real JSON, real caching, real upstream calls, real fallbacks.
- The detection ranking and the per-scheme reasoning.

**Mocked or absent:**

- Card numbers and products are **fictional**, fetched from randomapi.dev through the server.
- There is **no database**, no login, no saved history. The only things kept across a refresh are the theme and the section in the URL.
- The catalogue is a fixed sample; a valid barcode can legitimately return `product: null`.
- No tests, no lint config, no analytics.

One-line framing: *"The maths and the measurement are real; the data is fake by design, because testing a checksum does not require a real card."*

---

## 10. What to learn next

In order, each one small enough to finish:

1. **Add a real router.** Hashes work; React Router or TanStack Router turns them into real paths (`/typos`), typed params and nested layouts. The views keep the same props. (~1 file)
2. **Persist one more thing.** The theme is already in `localStorage`; save the last specimen (`raw`) the same way. (~10 lines)
3. **Extend the fixtures.** `scripts/verify-fixtures.ts` already pins every engine against published vectors (`npm run verify`, also run in CI). Adding one case for a scheme you touch is the cheapest way to keep the arithmetic honest.
4. **Add Zod** to `POST /api/scan`, then delete the hand-written checks. You will understand §7.5 by doing it.
5. **Add a real database** (D1 or Postgres) with the `scans` table from §7.4 and a `/api/history` endpoint. Now you own a schema, a migration and a query.
6. **Deploy** the worker form (`worker.ts`) and re-run §5 against the public URL — every local assumption about ports and proxies gets tested there.

Learn the words by using them in a sentence about your own code. "`CardRecord` is the schema for one card; the API returns `ListResponse<CardRecord>`; the server validates the body because TypeScript types are erased at runtime." That sentence is most of what a technical judge is listening for.
