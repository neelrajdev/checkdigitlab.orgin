# Check Digit Lab

A browser lab for the arithmetic hiding in every barcode, card number and ID: it validates a specimen, breaks it
on purpose, and then **measures** what each scheme can and cannot catch. Nothing on the evidence board is quoted
from a paper — every rate is enumerated in your browser and reproducible from a seed.

![The validate screen in dark mode](artifacts/final-dark-validate.png)

## What it does

- **Validate** — type any barcode, card or ID number and see the check digit arithmetic digit by digit: the weights,
  the products, the sum, the remainder, and the digit the number demands. A "find digit" mode goes the other way and
  appends the missing check digit to the digits you already have.
- **Typo lab** — breaks the specimen on purpose: every single-digit mistake, every neighbouring swap, every jump
  swap, every twin error, every dropped and doubled digit — then shows exactly which variants slipped through and why.
- **Evidence board** — a seeded sweep of every scheme, a detection matrix (12 schemes × 6 mistake families), a method
  panel stating what the percentages are and are not, and Markdown export of every table.
- **Mock API** — six endpoints on a Hono server, with a UI that shows the request, the response and the latency.

Every run is citable: the hash carries the section, the specimen, the pinned scheme and the seed, so
`#validate?code=US0378331005&scheme=isin&seed=42` reproduces the screen.

## Quick start

```bash
npm install
npm run dev        # web on :3000 (proxying /api), mock API on :8787
```

| Script | What it does |
| --- | --- |
| `npm run dev` | API (`tsx watch server.ts`) and Vite together |
| `npm run api` | Just the mock API on :8787 |
| `npm run build` | `tsc --noEmit && vite build` → `dist/` |
| `npm run preview` | Serves the built app plus the API |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run verify` | Engine fixtures **and** the scanner's failure paths |
| `npm run verify:fixtures` | Just the twelve engines (43 checks) |
| `npm run verify:scanner` | Just the camera state machine (28 checks, no camera needed) |

## The twelve engines

| id | Name | Length | Family | Example |
| --- | --- | --- | --- | --- |
| `ean13` | EAN-13 | 13 | GS1 mod 10 | `4006381333931` |
| `upca` | UPC-A | 12 | GS1 mod 10 | `036000291452` |
| `upce` | UPC-E | 8 | GS1 mod 10 | `01234565` |
| `ean8` | EAN-8 | 8 | GS1 mod 10 | `96385074` |
| `itf14` | ITF-14 (GTIN-14) | 14 | GS1 mod 10 | `04006381333931` |
| `isbn13` | ISBN-13 | 13 | GS1 mod 10 | `9780306406157` |
| `luhn` | Luhn (mod 10) | 13–19 | Luhn mod 10 | `4242424242424242` |
| `imei` | IMEI | 15 | Luhn mod 10 | `490154203237518` |
| `isbn10` | ISBN-10 | 10 | mod 11 | `0306406152` |
| `verhoeff` | Verhoeff | 10 | dihedral D5 | `8181876292` |
| `damm` | Damm | 10 | quasigroup | `8556585052` |
| `isin` | ISIN | 12 (alphanumeric) | Luhn mod 10 (expanded) | `US0378331005` |

## Function reference

Every exported function, component and hook, plus the internal helpers that carry real logic. Signatures are
abbreviated to the argument names that matter.

### `src/schemes/types.ts` — the contract

| Symbol | Meaning |
| --- | --- |
| `Scheme` | One engine: `id`, `name`, `short`, `kind` (`barcode`/`card`/`id`), `family`, `blurb`, `modulus`, `lengths`, `example`, `misses` (its documented blind spot), plus `fits`, `detectScore`, `compute`, `explain`. |
| `Explanation` | The result of a check: `code`, `body`, `given`, `computed`, `valid`, `formula` and the `arithmetic` that proves it. |
| `Arithmetic` | Union of `{ kind: 'weighted', rows, sum, modulus, remainder, total }` and `{ kind: 'stateful', rows, modulus, finalState }`. |
| `WeightedRow` | One body digit: `position`, `digit`, `weight`, `product`. |
| `StateRow` | One state-machine step: `position`, `digit`, `from`, `to`. |
| `SchemeKind` | `'barcode' \| 'card' \| 'id'` — drives which visual the UI renders. |

### `src/schemes/gs1.ts` — GS1 mod 10 family

| Function | What it does |
| --- | --- |
| `gs1Compute(body)` | The check digit for a GS1 body (weights 3,1,3,1 anchored at the right). |
| `gs1Explain(code)` | Full `Explanation` with a weighted row per body digit. |
| `makeGs1Scheme(params)` | Builds a `Scheme` from `{ id, name, short, length, blurb, example, misses, prefix?, score }`; `prefix` (e.g. `978`) only raises detect priority, never counts as an error caught. |
| `EAN8`, `UPCA`, `EAN13`, `ISBN13` | The four schemes built from it. Internal: `weightsFor(bodyLength)`. |

### `src/schemes/extras.ts` — UPC-E, ITF-14, IMEI, ISIN

| Function | What it does |
| --- | --- |
| `upceToUpca(code)` | Expands an 8-digit UPC-E to its 12-digit UPC-A form, or `null` if it cannot be expanded. |
| `UPCE` | 8-digit compressed barcode; `compute`/`explain` run over the expansion. |
| `ITF14` | 14-digit carton code, built with `makeGs1Scheme`. |
| `IMEI` | 15-digit handset identity, Luhn; `detectScore` only stays high for real reporting-body prefixes. Internal: `IMEI_PREFIXES`. |
| `isinExpand(code)` | Spells letters as two digits each (A = 10 … Z = 35). |
| `ISIN` | 12-character security identifier: `fits` gates the format, arithmetic is Luhn over the expansion. |

### `src/schemes/luhn.ts` — Luhn

| Function | What it does |
| --- | --- |
| `luhnWeights(bodyLength)` | Weights 2,1,2,1 … anchored at the right of the **body**. |
| `luhnCompute(body)` | The check digit, using the digit sum of each doubled value. |
| `luhnExplain(code)` | Weighted explanation with `contribution = digitSum(digit × weight)`. |
| `LUHN` | Card scheme (13–19 digits); `detectScore` prefers a known IIN. |

### `src/schemes/isbn10.ts`, `verhoeff.ts`, `damm.ts`

| Function | What it does |
| --- | --- |
| `ISBN10` | Weights 10…2 modulo 11, `X` for a check value of 10. Internal: `checkFromSum(sum)`. |
| `verhoeffCompute(body)` | Check digit from the dihedral group D5, `startIndex = 1` for generation. |
| `verhoeffExplain(code)` | State rows right-to-left, `valid` when the state returns to 0 (`startIndex = 0`). |
| `VERHOEFF` | The scheme object (10-digit formats, example `8181876292`); internal `interim(digits, startIndex)` runs the machine. The 1969 vector `2363` is still asserted in the fixture script. |
| `dammCompute(body)` | Check digit as the interim state of Damm's quasigroup (diagonal of zeros). |
| `dammExplain(code)` | State rows; `valid` when the full number ends on state 0. |
| `DAMM` | The scheme object (example `8556585052`); internal `interim(digits)`. The 2004 vector `5724` is still asserted in the fixture script. |

### `src/schemes/weighted.ts` — shared arithmetic

| Function | What it does |
| --- | --- |
| `digitSum(value)` | Digit sum of a product, for Luhn's `18 → 9`. |
| `weightedExplanation(code, opts)` | Builds body/given rows, the sum, the computed digit and `valid`, over any `{ modulus, weights, contribution?, compute, formula, totalFor? }`. This is what makes GS1, Luhn, ISBN-10 and ISIN share one renderable proof. |

### `src/schemes/brands.ts` — card networks

| Function | What it does |
| --- | --- |
| `hasKnownIin(pan)` | True when the prefix belongs to a real network **and** the length could be a PAN — keeps a Luhn-valid barcode from reading as a card. |
| `detectBrand(pan)` | `{ id, label, accent }` for Visa, Mastercard, Amex, Discover, JCB, UnionPay, Diners, or "Unknown network". |
| `brandLengthOk(pan, brandId)` | Per-network length rule (Amex 15, Diners 14, Visa/MC 13/16/19, …). |

### `src/schemes/registry.ts` — discovery and generation

| Function | What it does |
| --- | --- |
| `SCHEMES` | The twelve engines in display order. |
| `SCHEME_ORDER` | Their ids. |
| `normalise(input)` | Strips spaces, dashes, dots and underscores; uppercases. |
| `schemeById(id)` | Lookup with EAN-13 as the fallback. |
| `candidatesFor(raw)` | Every scheme whose length/alphabet fits, ranked by format likelihood, with a valid check digit worth +18 only as a tie-breaker. |
| `primaryScheme(raw)` | The top candidate, or `null`. |
| `schemeLabel(scheme)` | Short label for a scheme. |
| `randomValidCode(scheme, rand)` | A valid specimen for any scheme, with plausible prefixes per engine. |
| `formatGrouped(code, group = 4)` | `"4006 3813 3393 1"` style grouping. Internal: `DIGITS`, `ISIN_PREFIXES`. |

### `src/sim/rng.ts` — determinism

| Function | What it does |
| --- | --- |
| `mulberry32(seed)` | 32-bit PRNG; every seeded run in the lab goes through it. |
| `pick(items, rand)` | Uniformly picks one item. |

### `src/sim/mutations.ts` — the mistake engine

| Function | What it does |
| --- | --- |
| `FAMILIES` | The six mistake families with label, blurb and whether length is preserved. |
| `ARITHMETIC_FAMILIES` | The four same-length families used by the board (`substitution`, `transposition`, `jump`, `twin`). |
| `familyMeta(id)` | Metadata for one family. |
| `buildMutations(code)` | Enumerates every variant: all 9 replacements per digit position, every neighbouring swap, every jump swap, every twin replacement, every drop and every duplicate. **Digits only** — a letter is not a digit typo. |
| `evaluate(scheme, original, mutation)` | Runs a variant the way a reader would: length/format gate first, then arithmetic; returns `caught`, `reason` and before/after snapshots. |
| `peekSweep(scheme, code, families?)` | Synchronous cache read, for painting a first frame. |
| `runSweep(scheme, code, families?)` | The whole sweep, memoised (24 entries). |
| `randomMutation(code, rand, family?)` | One realistic mistake without enumerating the space; used by the 1,000-typist batch. Internal: `snapshot`, `sweepKey`, `computeSweep`, `isDigit`. |

### `src/sim/batch.ts` — sweeps, batches and the board

| Function | What it does |
| --- | --- |
| `runBatch(scheme, trials, seed)` | 1,000 seeded typists with realistically weighted mistake types; memoised per `schemeId:trials:seed`. |
| `peekBoard(samplesPerScheme, seed)` | Cache read for the evidence board. |
| `computeBoard(samplesPerScheme, seed)` | All rows at once. |
| `computeBoardRow(scheme, samplesPerScheme, seed)` | One row, so the view can build the table one scheme per frame instead of blocking a frame on the whole sweep. |
| `storeBoard(samplesPerScheme, seed, rows)` | Stores a board it did not build (used by the idle warm-up). |
| `warmBoard(samples = 8, seed = 42)` | Builds the default board during idle time, one scheme per `requestIdleCallback`. |
| Internal | `weightedFamily(rand)`, `simulateBatch`, `codeWithTwinPair` (a specimen that really contains a repeated pair), `remember` (8-entry LRU), `sweepBoard`. |

### `src/sim/matrix.ts`, `src/sim/specimens.ts`

| Function | What it does |
| --- | --- |
| `getMatrix()` | The 12 × 6 detection matrix, computed once and cached: one specimen per scheme, all six families. |
| `specimenFor(scheme)` | The documented example each scheme is measured on (seeded generation for the two stateful schemes). |

### `src/lib/urlState.ts` — the link *is* the state

| Function | What it does |
| --- | --- |
| `readHash(hash?)` | `{ section, params }` from `#validate?code=…&seed=…`. |
| `writeHash(section, state)` | Writes section + code + scheme + seed with `replaceState`, so typing never builds back-button entries. |
| `permalink(section, code, scheme, seed)` | Absolute shareable URL for the current specimen. |

### `src/lib/export.ts`, `theme.ts`, `useApi.ts`, `motion.tsx`

| Function | What it does |
| --- | --- |
| `markdownTable(headers, rows)` | Any measured table as Markdown. |
| `downloadText(filename, text, type?)` | Saves text from the browser (export fallback). |
| `useTheme()` | `{ theme, toggle }`, persisted in `localStorage['cdl-theme']`, applied to `<html data-theme>`. Internal: `initialTheme()`. |
| `useApi(path)` | `{ loading, data, error, reload }` with a per-path cache so a remount paints data before revalidating. |
| `requestJson(path, method, body?)` | `{ data, status, ms, path, method }` — the latency the API view displays. |
| `prefersReducedMotion()` | One shared `matchMedia` check for every primitive. |
| `cssVars(vars)` | Types inline custom properties (`--i`, particle vectors). |
| `CountUp({ value, decimals, suffix, duration })` | Animates a number once, writing to the DOM node instead of re-rendering React per frame. |
| `Burst({ token, count })` | Particle burst; re-render with a new `token` to fire again. |

### `src/lib/scanner.ts` — the camera state machine

| Function | What it does |
| --- | --- |
| `startScanner(deps, handlers)` | Runs one scan from injected parts: `getDetector`, `getUserMedia`, `requestFrame`/`cancelFrame` and a duck-typed `<video>`. Emits `starting` → `scanning`, then either one cleaned code or an `error` sentence. Every ending goes through a single `release()` that stops the tracks, cancels the pending frame and clears `srcObject`; a frame that lands after an ending emits nothing. Returns `{ stop }`. |
| `cameraReason(error)` | Maps a refused, a missing and a busy camera to three different sentences. |
| `barcodeDetector()` | The browser's constructor, or `null` outside a browser. |
| `SCAN_FORMATS`, `MAX_FAILURES` | The formats requested, and the 12-frame budget after which a detector that never answers is declared dead. Internal: `cleanCode`. |

### `src/components/` — presentation

| Component / function | What it does |
| --- | --- |
| `Panel({ eyebrow, title, actions, children, flush })` | The card used by every view. |
| `Badge({ children, tone })`, `Stat({ label, value, hint, tone })`, `Bar({ value, tone })`, `Empty({ children })` | Small shared primitives. |
| `SpecimenInput({ raw, onRawChange, code, candidates, mode, …, shareUrl })` | The specimen field: check/find-digit modes, scheme chips, samples, scan, copy-link, clear, digit strip. Internal: `SAMPLES`. |
| `DigitStrip({ code, size, showIndex, missingCheck })` | Digits with the check digit highlighted, or a `?` slot in find-digit mode. |
| `modulesFor(code)` | The 95 EAN-13 modules as a bit string, or `null`. Internal: `toEan13`. |
| `BarcodeSvg({ code, height })` | Renders those modules as bars with guard patterns and the check digit emphasised. |
| `CardFace({ pan, holder, expMonth, expYear, dimmed })` | The card visual, branded by `detectBrand`. |
| `IdChip({ code, schemeName, kind })` | ID/book chip for the identifier schemes. |
| `SpecimenVisual({ scheme, code })` | Picks the barcode, card or chip visual from `scheme.kind`. |
| `Reasoning({ explanation, scheme })` | The arithmetic table plus the proof (`sum`, `total`, `total mod modulus`) or the state machine's path to zero. |
| `SectionNav({ sections, active, theme, onSelect })` | The floating pill: dark orb that expands, light text pill with per-letter swap, mobile bottom pill. Measured marker, `ResizeObserver`, `transitionend` re-measure. Internal: `SwapWord`, `useWide`, `ICONS`. |
| `ThemeToggle({ theme, onToggle })` | Sun/moon swap driven by the Web Animations API, reversible mid-flight. Internal: `arc`, `easeOutBack`, `setting`, `rising`. |
| `PageTransition({ active, index, render })` | One slide per section change, direction from the index delta. |
| `CopyLink({ url, label })` | Copies a permalink, falling back to a prompt when the clipboard is blocked. |
| `ExportButton({ getText, filename, label })` | Copies Markdown, or saves it as a file when the clipboard is unavailable. |
| `ScanButton({ onDetected })` | Thin shell: owns the dialog and the `<video>`, delegates every camera outcome to `startScanner`. Renders nothing where `BarcodeDetector` is missing. |

### `src/views/` — the four sections

| Component | What it does |
| --- | --- |
| `ValidateView({ raw, onRawChange, code, scheme, candidates, onPickScheme, onShuffle, onSample, shareUrl })` | Specimen, verdict, what-it-looks-like, the arithmetic, the rule card and "same digits, every engine". Computes completions for find-digit mode and fires one burst per acceptance. |
| `TypoLabView({ code, scheme })` | Attacker view: family filters, totals, per-family rates, every escape with its own arithmetic, and the 1,000-typist batch. Internal: `tone(rate)`, `EscapeRow`. |
| `BoardView({ onLoad, currentSchemeId, seed, onSeed })` | Seeded board built one scheme per frame, detection matrix, three lessons, the limits of the idea, and the method panel. Internal: `cellClass`, `demoCodeFor`. |
| `ApiView({ code, onLoad })` | Endpoint list with send buttons, response viewer with history, and the loaded catalogue/cards. Internal: `SourceBadge`, `isList`, module-level `sessionEntries`. |

### `src/App.tsx` — shell and orchestration

| Symbol | What it does |
| --- | --- |
| `App()` | Owns the specimen, pinned scheme, seed and section; syncs them to the hash; warms the board; renders header, nav, view and footer. |
| `sectionFromHash()` | Which section the hash names (internal). |
| `numberFrom(value)` | Parses a positive seed from a query value (internal). |
| — | `goToSection(id)`, `setSection(id)`, `shuffle()`, `load(code)`, `loadSample(code, schemeId)` are the callbacks it hands to views. |

### Backend and tooling

| File / route | What it does |
| --- | --- |
| `GET /api/health` | Service metadata, the twelve schemes with their lengths, upstream URLs. |
| `GET /api/products?category=&count=&currency=&seed=` | Dummy catalogue, proxied and re-checked server-side; falls back to bundled rows when the upstream is down. |
| `GET /api/cards?brand=&count=&seed=` | Fictional cards with the Luhn verdict computed on the server. |
| `GET /api/cards/:pan` | One card: brand, `luhnValid`, expected vs given digit, length rule. |
| `GET /api/barcodes/:code` | Scheme verdict plus catalogue match, or `null` with an honest note. |
| `POST /api/scan` | The mock till: re-verifies `{ "code": … }` with 120–380 ms of simulated latency. |
| `app.notFound` | JSON 404 with the path. |
| Internal (`src/api/app.ts`) | `fetchUpstream(url)` (5 s timeout, 5 min cache, `live`/`cache`/`fallback`), `clampInt`, `meta`, `toProduct`, `toCard`. |
| `src/api/types.ts` | `ProductRecord`, `CardRecord`, `ListMeta`, `ListResponse`, `ScanResponse`, `HealthResponse`, `Source`. |
| `server.ts` | Hono app on `@hono/node-server`, port `PORT ?? 8787`. |
| `worker.ts` | Cloudflare Worker entry: `/api/*` → the same Hono app, everything else → `env.ASSETS`, with an SPA fallback to `/`. |
| `vite.config.ts` | Port 3000, `host: 0.0.0.0`, `/api` proxied to `127.0.0.1:8787`, extra preview hosts from `VITE_ALLOWED_HOSTS`, `es2022` build with no sourcemaps. |
| `scripts/verify-fixtures.ts` | 43 checks: 26 published vectors, every engine's own example recomputed, the documented blind spots, and two UPC-E → UPC-A expansions. Prints the totals and exits non-zero on any mismatch. |
| `scripts/verify-scanner.ts` | 28 checks over the camera state machine: no detector, no camera API, refused permission, no device, busy camera, a throwing constructor, a dead detector, closing mid-frame, a successful read, and quiet waiting before the first frame. Exits non-zero on any regression. |
| `index.html` | Pre-paint theme script (no dark flash), fonts, meta description. |
| `src/main.tsx` | React root in `StrictMode`. |

## Verify the arithmetic

`npm run verify` runs `scripts/verify-fixtures.ts`: published example numbers from each scheme's own standard, plus
the blind spots each scheme is famous for. It caught two real defects (and one wrong expectation of mine) the day it
was written.

```
fixtures     26 published vectors (the 1969 Verhoeff 2363 and 2004 Damm 5724 among them)
generation   every engine's own canonical example recomputed, 12 checks
blind spots  EAN-13 misses 3↔8 swaps; Verhoeff and Damm catch them, 3 checks
expansion    UPC-E → UPC-A for two documented pairs, 2 checks

43 checks passed across 12 engines
```

`npm run verify:scanner` drives `src/lib/scanner.ts` with a fake camera and a fake frame clock, so refused permission, a missing
device, a missing camera API, a detector that will not start, one that stops answering and the dialog closing mid-frame are
all asserted in Node rather than by hand in a browser. It exits non-zero if any path regresses.

CI (`.github/workflows/ci.yml`) runs it before `npm run build`, on every push to `main` and every pull request.

## What is real, what is simulated

| Real | Simulated |
| --- | --- |
| The check-digit algorithms, and the fixtures that pin them | The products, prices and cardholders behind the mock API |
| The sweeps and rates (computed locally, seeded) | The API's upstream latency (120–380 ms of `setTimeout`) |

The mock API serves a small fictional catalogue so the API section has something to fetch. No real account data is
requested, stored or validated anywhere in the app. The UI also keeps working when the upstream is unreachable: the
server answers with its bundled rows and says so in `meta.source`.

## Where a change goes

| You want to change… | Go to |
| --- | --- |
| How a scheme computes its digit | `src/schemes/*.ts` (`gs1.ts`, `extras.ts`, `luhn.ts`, `isbn10.ts`, `verhoeff.ts`, `damm.ts`) |
| Which scheme wins when two fit | `src/schemes/registry.ts` (`candidatesFor`) |
| What a mistake type means | `src/sim/mutations.ts` (`FAMILIES`, `buildMutations`) |
| A rate, a matrix cell, a batch | `src/sim/batch.ts`, `src/sim/matrix.ts` |
| Copy, layout, sections | `src/views/*`, `src/components/*`, `src/styles.css` |
| A new endpoint | `src/api/app.ts` (and `src/api/types.ts`) |

## Field guide

`GUIDE.md` is the long version: how to run it, how to watch it think in DevTools, a 12-point self-test, a schema
walkthrough, a glossary and a file map. Start there if you want to learn the concepts, not just the app.

## Licence

MIT — see [LICENSE](LICENSE).
