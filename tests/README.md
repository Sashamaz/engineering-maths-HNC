# Tests

Automated tests for the Engineering Maths app. They run the real app in a
headless browser (jsdom) and exercise the service worker with stubbed
ServiceWorker globals — no real browser needed.

## Run them

```sh
npm install   # once, installs jsdom
npm test      # serves the repo, runs every suite, exits non-zero on failure
```

`npm test` starts a small static server on a free port, runs each suite
against it, prints a PASS/FAIL line per suite, and shuts the server down.

To run a single suite directly, start a server first, then point the suite
at it:

```sh
python3 -m http.server 8765   # from the repo root, in another terminal
TEST_BASE_URL=http://127.0.0.1:8765 node tests/app-test.js
```

(The service-worker suite, `sw-test.js`, reads `sw.js` and `index.html`
from disk and needs no server.)

## Suites

- `app-test.js` — app regression: directory renders, lesson renders, quiz
  renders 4 options, a correct answer raises mastery 0 → 22, Spaced
  Learning keeps the lesson top bar hidden, theme/manifest/SW registration
  present.
- `sw-test.js` — service worker: install precaches the app shell (11 local
  + 6 CDN), activate purges stale caches, fetch routing (Firebase bypass,
  network-first HTML, exact-URL cache-first versioned scripts, offline
  fallbacks), POST ignored.
- `exam-test.js` — timed mock exam (20 questions, countdown, locked nav,
  per-module breakdown, review) and scratchpad PNG export (real stroke set,
  `eng-maths-<topic>-<date>.png` filename).
- `numeric-test.js` — Exam Input mode: an independent parser cross-checks
  Gemini's `parseEngineeringValue` against real generated questions across
  all 12 modules; exact and 1%-off answers pass, 10%-off fails, SI prefix
  conversion works, empty submit is a no-op, non-numeric questions fall back
  to multiple choice, the mock exam stays multiple choice.
- `home-test.js` — returning-user loads: a saved lesson view, a saved
  Spaced Learning view, and a fresh load must all land on the module
  directory with a working app (regression test for the December 2026
  `BASE_UNIT_SET` crash on load).
- `toggle-test.js` — Exam Input toggle on a multi-part topic (0.1: every
  question falls back with a plain explanation) and on a single-value topic
  (0.2: every question shows the number box).

Tests also run automatically on every push to `main` via GitHub Actions
(see `.github/workflows/test.yml`).
