# Site motion design — Check Digit Lab

Date: 2026-12-03
Status: implemented

## Goal

The chrome was animated (nav orb, theme sun/moon, page slide) and the content was
static. Add motion throughout the content that carries information, without
removing any existing animation, without a motion library, and without spending
the main-thread budget won back in the performance pass.

## Decisions

- **Level: instrumented.** Every animation communicates something: state change,
  arrival order, progress, or emphasis. No idle decoration except the light-theme
  paper texture.
- **Signature moment: the verdict.** ACCEPTED stamps in (scale/rotate overshoot),
  the ring pulses once and 14 particles escape it. REJECTED shakes. One burst per
  acceptance, never per keystroke.
- **Section change: the slide stays** (280ms directional) and the active nav pill
  slides to its new tab. The pill is a measured, text-free element; a
  `document.startViewTransition` morph was tried first and rejected because it
  scales the label snapshot and draws the outgoing and incoming labels on top of
  each other for the length of the transition.

## Primitives (`src/lib/motion.tsx`)

- `prefersReducedMotion()` — one shared `matchMedia` read.
- `CountUp` — writes `textContent` from a single rAF loop, so counters cost no
  React renders. Used on mount-stable numbers only (typo-lab stats, batch
  results, board totals), never on values that change per keystroke.
- `Burst` — 14 spans with `--tx/--ty/--rot/--delay`, removed with the parent.
- `cssVars()` — typed helper for inline custom properties.

## Rules applied

- Only `transform`, `opacity`, `clip-path` and `filter` are animated; no layout
  properties.
- Animations run on mount or on a real state change. Typing never triggers an
  animation on unchanged elements; only cells that actually change mount.
- Stagger: `--i * 45ms` where a list knows its index, `nth-child` delays
  otherwise, capped at six steps.
- `prefers-reduced-motion: reduce` removes every added animation and particle and
  turns the nav marker into a jump.

## Per section

| Section | Motion |
| --- | --- |
| Validate | digit cell pops when it changes, check digit lands last, verdict stamp/shake/particles, ring pulse, pair rows stagger, calc rows fade in |
| Typo lab | stats and percentages count up, family rows stagger, bars grow from zero, chips pop, escape rows fade in |
| Mock API | endpoint rows and history stagger, response payload wipes in, catalogue cards stagger |
| Evidence board | rows fade in as each scheme finishes, cell values flash, totals count up, "Sweeping…" plate scans |
| Chrome | nav marker slides, buttons press to 0.98, existing orb/theme/letter animations untouched |

## Light theme (added in the same pass)

Paper rather than inverted dark: 22px dot grid with a slow 38s drift, a warm
corner light that breathes over 14s, layered card shadows, white digit cells, and
a lime gradient behind the active nav tab. All of it survives reduced motion.
