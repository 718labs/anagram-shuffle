// Anagram Shuffle engine — pure, DOM-free.
import { WORDS, DICTIONARY, SEEDS } from "./words.js";

export { WORDS, SEEDS };
export const ROUND_SECONDS = [60, 90, 180];
export const SCORE_TABLE = { 3: 100, 4: 200, 5: 400, 6: 700, 7: 1200 };
export const PANGRAM_BONUS = 500;

export function scoreWord(word) {
  const w = String(word || "").toUpperCase();
  const base = SCORE_TABLE[w.length] || 0;
  return base;
}

export function isPangram(word, letters) {
  const w = String(word || "").toUpperCase();
  if (w.length !== 7) return false;
  const pool = [...String(letters || "").toUpperCase()].sort().join("");
  return [...w].sort().join("") === pool;
}

export function wordScore(word, letters) {
  return scoreWord(word) + (isPangram(word, letters) ? PANGRAM_BONUS : 0);
}

export function letterCounts(str) {
  const c = {};
  for (const ch of String(str || "").toUpperCase()) c[ch] = (c[ch] || 0) + 1;
  return c;
}

// Can `word` be built from the 7 pool letters (each tile used at most once)?
export function fitsLetters(word, letters) {
  const pool = letterCounts(letters);
  for (const ch of String(word || "").toUpperCase()) {
    if (!pool[ch]) return false;
    pool[ch] -= 1;
  }
  return true;
}

export function inDictionary(word) {
  const w = String(word || "").toUpperCase();
  if (DICTIONARY.has(w)) return true;
  // Accept simple plurals of listed words (CAT -> CATS, BOX -> BOXES handled by base check).
  if (w.endsWith("S") && DICTIONARY.has(w.slice(0, -1))) return true;
  if (w.endsWith("ES") && DICTIONARY.has(w.slice(0, -2))) return true;
  return false;
}

// Validate a submission. Returns { ok, reason, points }.
export function validateWord(word, letters, found = []) {
  const w = String(word || "").toUpperCase().trim();
  if (w.length < 3) return { ok: false, reason: "too-short", points: 0 };
  if (w.length > 7) return { ok: false, reason: "too-long", points: 0 };
  if (!/^[A-Z]+$/.test(w)) return { ok: false, reason: "letters-only", points: 0 };
  if (!fitsLetters(w, letters)) return { ok: false, reason: "not-in-letters", points: 0 };
  if (found.includes(w)) return { ok: false, reason: "already-found", points: 0 };
  if (!inDictionary(w)) return { ok: false, reason: "not-a-word", points: 0 };
  return { ok: true, reason: "ok", points: wordScore(w, letters) };
}

export function possibleWords(letters) {
  return WORDS.filter((w) => fitsLetters(w, letters));
}

export function maxScore(letters) {
  return possibleWords(letters).reduce((sum, w) => sum + wordScore(w, letters), 0);
}

// Deterministic PRNG (mulberry32) seeded from a string.
export function seedFromString(str) {
  let h = 2166136261;
  for (const ch of String(str)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rngFromSeed(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleLetters(letters, rng = Math.random) {
  const arr = [...String(letters).toUpperCase()];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join("");
}

// Daily puzzle: same 7 letters for everyone on a given local date (YYYY-MM-DD).
export function dailyPuzzle(dateStr) {
  const rng = rngFromSeed(seedFromString("anagram-shuffle:" + dateStr));
  const seed = SEEDS[Math.floor(rng() * SEEDS.length)];
  const letters = shuffleLetters(seed, rng);
  return { date: dateStr, seed, letters };
}

export function randomPuzzle(rng = Math.random) {
  const seed = SEEDS[Math.floor(rng() * SEEDS.length)];
  return { seed, letters: shuffleLetters(seed, rng) };
}

export function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function yesterdayStr(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d - 1);
  return todayStr(dt);
}

// Streak update when a daily round is completed.
export function nextStreak(prev, dateStr) {
  const { streak = 0, lastDailyDate = null } = prev || {};
  if (lastDailyDate === dateStr) return { streak, lastDailyDate };
  if (lastDailyDate === yesterdayStr(dateStr)) return { streak: streak + 1, lastDailyDate: dateStr };
  return { streak: 1, lastDailyDate: dateStr };
}

export function rankFor(score, max) {
  if (!max) return "—";
  const r = score / max;
  if (r >= 0.7) return "Word Master";
  if (r >= 0.5) return "Sharp";
  if (r >= 0.35) return "Strong";
  if (r >= 0.2) return "Warming up";
  if (r > 0) return "Getting started";
  return "—";
}
