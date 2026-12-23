import { test } from "node:test";
import assert from "node:assert/strict";
import {
  scoreWord, wordScore, isPangram, fitsLetters, inDictionary, validateWord,
  dailyPuzzle, randomPuzzle, shuffleLetters, nextStreak, possibleWords, SEEDS, WORDS,
} from "../src/engine.js";

test("scoring by length", () => {
  assert.equal(scoreWord("CAT"), 100);
  assert.equal(scoreWord("PLAN"), 200);
  assert.equal(scoreWord("PLANE"), 400);
  assert.equal(scoreWord("PLANET"), 700);
  assert.equal(scoreWord("PLANETS"), 1200);
  assert.equal(scoreWord("AT"), 0);
});

test("pangram bonus for using all seven letters", () => {
  assert.ok(isPangram("PLANETS", "SPLANTE"));
  assert.ok(!isPangram("PLANET", "PLANETS"));
  assert.ok(!isPangram("PLANETS", "GARDENS"));
  assert.equal(wordScore("PLANETS", "PLANETS"), 1700);
  assert.equal(wordScore("PLANE", "PLANETS"), 400);
});

test("letter use: each tile at most once", () => {
  assert.ok(fitsLetters("PLANE", "PLANETS"));
  assert.ok(!fitsLetters("PLANE", "GARDENS"));
  assert.ok(!fitsLetters("PAPER", "PLANETS")); // only one P
  assert.ok(!fitsLetters("SEEN", "LISTENS"));  // LISTENS has only one E
  assert.ok(fitsLetters("SENT", "LISTENS"));
});

test("dictionary validation incl. plurals", () => {
  assert.ok(inDictionary("PLANET"));
  assert.ok(inDictionary("CATS"));      // plural of CAT
  assert.ok(inDictionary("BOXES"));     // plural of BOX
  assert.ok(!inDictionary("ZZZZZ"));
  assert.ok(!inDictionary("QWERTY"));
});

test("validateWord reasons", () => {
  assert.equal(validateWord("AT", "PLANETS").reason, "too-short");
  assert.equal(validateWord("PLANETSS", "PLANETS").reason, "too-long");
  assert.equal(validateWord("DOG", "PLANETS").reason, "not-in-letters");
  assert.equal(validateWord("PLANE", "PLANETS", ["PLANE"]).reason, "already-found");
  assert.equal(validateWord("PLEANT", "PLANETS").reason, "not-a-word");
  const ok = validateWord("PLANE", "PLANETS");
  assert.ok(ok.ok); assert.equal(ok.points, 400);
});

test("daily puzzle is deterministic and 7 letters", () => {
  const a = dailyPuzzle("2026-12-23");
  const b = dailyPuzzle("2026-12-23");
  assert.deepEqual(a, b);
  assert.equal(a.letters.length, 7);
  assert.equal([...a.letters].sort().join(""), [...a.seed].sort().join(""));
  const c = dailyPuzzle("2026-12-24");
  assert.ok(SEEDS.includes(c.seed));
});

test("every seed has a healthy set of findable words", () => {
  for (const seed of SEEDS) {
    assert.equal(seed.length, 7, seed);
    assert.ok(possibleWords(seed).length >= 14, `${seed}: ${possibleWords(seed).length}`);
  }
});

test("shuffle preserves letters; random puzzle valid", () => {
  const s = shuffleLetters("PLANETS", () => 0.42);
  assert.equal([...s].sort().join(""), [..."PLANETS"].sort().join(""));
  const p = randomPuzzle(() => 0.1);
  assert.equal(p.letters.length, 7);
  assert.ok(SEEDS.includes(p.seed));
});

test("streak logic", () => {
  assert.deepEqual(nextStreak(null, "2026-12-23"), { streak: 1, lastDailyDate: "2026-12-23" });
  assert.deepEqual(
    nextStreak({ streak: 3, lastDailyDate: "2026-12-22" }, "2026-12-23"),
    { streak: 4, lastDailyDate: "2026-12-23" });
  assert.deepEqual(
    nextStreak({ streak: 3, lastDailyDate: "2026-12-20" }, "2026-12-23"),
    { streak: 1, lastDailyDate: "2026-12-23" });
  assert.deepEqual(
    nextStreak({ streak: 3, lastDailyDate: "2026-12-23" }, "2026-12-23"),
    { streak: 3, lastDailyDate: "2026-12-23" });
});

test("dictionary sanity", () => {
  assert.ok(WORDS.length > 1500);
  for (const w of WORDS) assert.match(w, /^[A-Z]{3,7}$/);
  assert.equal(new Set(WORDS).size, WORDS.length);
});
