# Anagram Shuffle — SPEC

718labs client-only game. Zero-build vanilla HTML/CSS/ES modules, GitHub Pages `main`/root.
Live target: https://718labs.github.io/anagram-shuffle/

## Game
- Seven letter tiles per round; make as many words (3+ letters) as possible before time runs out.
- Modes: **Daily** (date-seeded, same letters for everyone, streak tracked, mid-round save/resume)
  and **Free play** (random seed letters any time).
- Round lengths: 60s / 90s (default) / 3 min.
- Scoring by length: 3=100, 4=200, 5=400, 6=700, 7=1,200; pangram (all seven letters) +500 bonus.
- Dictionary: ~1,900 curated family-safe words (`src/words.js`), plurals of listed words accepted.
  Seed words chosen so each letter set has 14+ findable words (asserted in tests).
- Input: tap/click tiles via unified Pointer Events (mouse/trackpad/touch/pen), physical keyboard
  (type, Enter submit, Backspace, Space shuffle). Hover styles gated to fine pointers.
- Shuffle rearranges tiles and preserves the in-progress word; Clear resets it.
- Found-words list with per-word points, pangrams highlighted; end-of-round overlay with score,
  rank, streak, missed-word examples, share result, practice/play again, review.
- Stats (localStorage): games, best score, best word count, total words, daily streak,
  dailies completed, best daily. Timer pauses when tab hidden.
- Web Audio sounds with mute; dark/light/felt themes; rules dialog with permanent
  "Install on your phone" section.

## PWA
- `manifest.webmanifest`: standalone, start_url/scope ".", 192/512 + maskable 512 icons.
- `sw.js`: precaches app shell (incl. `src/words.js`), cache-first static,
  network-first navigation fallback, versioned cache with old-cache cleanup.
- Install hint via `beforeinstallprompt`; iOS Share → Add to Home Screen hint.
- Favicons: `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png` (binary, web-upload on push).

## Asset versioning
CSS/JS referenced with `?v=20261223-anag001`. **Bump the version in `index.html` and the
cache name + precache URLs in `sw.js` together on any CSS/JS change.**

## Tests
`npm test` — scoring, pangram, letter-use, dictionary/plurals, validation reasons,
daily determinism, seed richness, shuffle, streaks, dictionary sanity, PWA wiring.
`npm run check` — syntax check all JS.
