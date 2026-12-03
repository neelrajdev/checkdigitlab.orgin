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
- **Evidence board** — a seeded sweep of every scheme, plus a detection matrix (12 schemes × 6 mistake families) and a
  method panel stating what the percentages are and are not.
- **Mock API** — six endpoints on a Hono server, with a UI that shows the request, the response and the latency.

Twelve engines, all implemented from their standards: EAN-13, UPC-A, **UPC-E**, EAN-8, **ITF-14 (GTIN-14)**, ISBN-13,
Luhn (cards and **IMEI**), ISBN-10, Verhoeff, Damm, and **ISIN** (alphanumeric, Luhn over expanded letters).

## Run it

```bash
npm install
npm run dev        # web on :3000, mock API on :8787
```

```bash
npm run build      # tsc --noEmit && vite build
npm run verify     # golden fixtures for all twelve engines
```

## Verify the arithmetic

`npm run verify` runs `scripts/verify-fixtures.ts`: published example numbers from each scheme's own standard, plus
the blind spots each scheme is famous for. It fails loudly if an engine changes behaviour.

```
fixtures     28 assertions over 12 engines
blind spots  EAN-13 misses 3↔8 swaps; Verhoeff and Damm catch them
expansion    UPC-E → UPC-A for two documented pairs
```

## The four sections are one page

Routing is in the hash, and the hash carries the state: `#validate?code=4006381333931&scheme=ean13&seed=42` is a
complete citation of a run. The **Copy link** button in the specimen panel produces exactly that URL.

## What is real, what is simulated

| Real | Simulated |
| --- | --- |
| The check-digit algorithms, and the fixtures that pin them | The products, prices and cardholders behind the mock API |
| The sweeps and rates (computed locally, seeded) | Nothing else — there is no analytics, no upload, no account |

The mock API serves a small fictional catalogue so the API section has something to fetch. No real account data is
requested, stored or validated anywhere in the app.

## Deployment

`worker.ts` is a Cloudflare Worker entry point: `/api/*` goes to the same Hono app, everything else to the static
build. The API also runs under Node (`npm start` equivalent: `npm run api`) for local development.

## Field guide

`GUIDE.md` is the long version: how to run it, how to watch it think in DevTools, a 12-point self-test, a glossary and
a file map. Start there if you want to learn the concepts, not just the app.

## Licence

MIT — see [LICENSE](LICENSE).
