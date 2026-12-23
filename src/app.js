import {
  dailyPuzzle, randomPuzzle, validateWord, shuffleLetters, wordScore,
  isPangram, possibleWords, maxScore, rankFor, todayStr, nextStreak,
} from "./engine.js";

const $ = (id) => document.getElementById(id);
const LS = {
  stats: "anagram-shuffle-stats",
  dailySave: "anagram-shuffle-daily-save",
  prefs: "anagram-shuffle-prefs",
};

const prefs = load(LS.prefs, { theme: "dark", sound: true, roundLen: 90 });
let stats = load(LS.stats, {
  games: 0, bestScore: 0, bestWords: 0, totalWords: 0,
  streak: 0, lastDailyDate: null, dailiesDone: 0, bestDaily: 0,
});

let mode = "daily";           // "daily" | "free"
let letters = "";             // pool, display order
let seedWord = "";
let used = [];                // tile indices in current word
let found = [];               // accepted words
let score = 0;
let timeLeft = prefs.roundLen;
let timer = null;
let playing = false;
let finished = false;

function load(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") }; }
  catch { return { ...fallback }; }
}
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }

// ---------- sound (Web Audio, mutable) ----------
let audioCtx = null;
function beep(freq, dur = 0.09, type = "sine", gain = 0.06) {
  if (!prefs.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch {}
}
const sndTap = () => beep(620, 0.05, "triangle", 0.04);
const sndGood = (n) => { beep(660 + n * 60, 0.1, "triangle"); setTimeout(() => beep(880 + n * 60, 0.12, "triangle"), 70); };
const sndBad = () => beep(180, 0.16, "sawtooth", 0.035);
const sndEnd = () => [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.18, "triangle"), i * 130));

// ---------- round setup ----------
function setupRound() {
  stopTimer();
  playing = false; finished = false;
  used = []; found = []; score = 0;
  timeLeft = prefs.roundLen;
  const today = todayStr();
  if (mode === "daily") {
    const p = dailyPuzzle(today);
    seedWord = p.seed; letters = p.letters;
    const saved = load(LS.dailySave, null);
    if (saved && saved.date === today && saved.letters) {
      letters = saved.letters; found = saved.found || [];
      score = saved.score || 0; timeLeft = saved.timeLeft ?? prefs.roundLen;
      finished = !!saved.finished;
    }
  } else {
    const p = randomPuzzle();
    seedWord = p.seed; letters = p.letters;
  }
  $("over-overlay").hidden = true;
  setMessage("");
  render();
}

function startRound() {
  if (finished) { // daily already done: replay as free-style practice on same letters
    found = []; score = 0; timeLeft = prefs.roundLen; finished = false;
  }
  playing = true;
  $("start-btn").hidden = true;
  startTimer();
  render();
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    timeLeft -= 1;
    if (timeLeft <= 5 && timeLeft > 0) beep(440, 0.06, "sine", 0.03);
    if (timeLeft <= 0) { timeLeft = 0; endRound(); }
    renderHud(); saveDaily();
  }, 1000);
}
function stopTimer() { if (timer) clearInterval(timer); timer = null; }

function saveDaily() {
  if (mode !== "daily") return;
  save(LS.dailySave, { date: todayStr(), letters, found, score, timeLeft, finished });
}

function endRound() {
  stopTimer(); playing = false; finished = true;
  sndEnd();
  stats.games += 1;
  stats.bestScore = Math.max(stats.bestScore, score);
  stats.bestWords = Math.max(stats.bestWords, found.length);
  stats.totalWords += found.length;
  if (mode === "daily") {
    const s = nextStreak(stats, todayStr());
    if (s.lastDailyDate !== stats.lastDailyDate) stats.dailiesDone += 1;
    stats.streak = s.streak; stats.lastDailyDate = s.lastDailyDate;
    stats.bestDaily = Math.max(stats.bestDaily, score);
  }
  save(LS.stats, stats); saveDaily();
  const possible = possibleWords(letters);
  const missed = possible.filter((w) => !found.includes(w))
    .sort((a, b) => b.length - a.length).slice(0, 6);
  $("over-title").textContent = mode === "daily" ? "Daily done!" : "Time!";
  $("over-detail").innerHTML =
    `<strong>${score.toLocaleString()}</strong> points · ${found.length} words · ${rankFor(score, maxScore(letters))}` +
    (mode === "daily" ? `<br>Streak: ${stats.streak} day${stats.streak === 1 ? "" : "s"}` : "") +
    (missed.length ? `<br>Some you missed: ${missed.join(", ")}` : "<br>You found every word we know!");
  $("again-btn").textContent = mode === "daily" ? "Practice again" : "Play again";
  $("over-overlay").hidden = false;
  render();
}

// ---------- input ----------
function currentWord() { return used.map((i) => letters[i]).join(""); }

function tapTile(i) {
  if (!playing || used.includes(i)) return;
  used.push(i); sndTap(); render();
}
function backspace() {
  if (!playing || !used.length) return;
  used.pop(); sndTap(); render();
}
function clearWord() { if (playing) { used = []; render(); } }
function shuffle() {
  if (!playing) return;
  const current = currentWord();
  letters = shuffleLetters(letters);
  used = [];
  for (const ch of current) {
    const idx = [...letters].findIndex((c, i) => c === ch && !used.includes(i));
    if (idx >= 0) used.push(idx);
  }
  sndTap(); render(); saveDaily();
}

const REASONS = {
  "too-short": "Words need at least 3 letters.",
  "too-long": "Too long — seven tiles max.",
  "letters-only": "Letters only.",
  "not-in-letters": "That uses letters you don't have.",
  "already-found": "Already found that one.",
  "not-a-word": "Not in our dictionary.",
};

function submit() {
  if (!playing) return;
  const word = currentWord();
  const res = validateWord(word, letters, found);
  if (!res.ok) {
    sndBad();
    setMessage(REASONS[res.reason] || "Nope.", true);
    const cur = $("current");
    cur.classList.remove("shake"); void cur.offsetWidth; cur.classList.add("shake");
    return;
  }
  found.push(word);
  score += res.points;
  used = [];
  sndGood(word.length);
  setMessage(isPangram(word, letters)
    ? `Pangram! ${word} +${res.points.toLocaleString()}`
    : `${word} +${res.points.toLocaleString()}`);
  render(); saveDaily();
}

function setMessage(text, bad = false) {
  const el = $("message");
  el.textContent = text;
  el.classList.toggle("bad", bad);
}

// ---------- render ----------
function fmtTime(s) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

function renderHud() {
  $("hud-score").textContent = score.toLocaleString();
  $("hud-words").textContent = found.length;
  const t = $("hud-time");
  t.textContent = fmtTime(timeLeft);
  t.classList.toggle("low", playing && timeLeft <= 10);
  $("hud-streak").textContent = mode === "daily" ? stats.streak : stats.bestScore.toLocaleString();
  $("hud-streak-label").textContent = mode === "daily" ? "Streak" : "Best";
  const fill = $("timebar-fill");
  fill.style.width = `${Math.max(0, (timeLeft / prefs.roundLen) * 100)}%`;
  fill.classList.toggle("low", playing && timeLeft <= 10);
}

function render() {
  renderHud();
  $("tab-daily").classList.toggle("active", mode === "daily");
  $("tab-free").classList.toggle("active", mode === "free");
  const startBtn = $("start-btn");
  startBtn.hidden = playing;
  startBtn.textContent = finished
    ? (mode === "daily" ? "Daily complete — practice again" : "Play again")
    : (found.length || score ? "Resume round" : mode === "daily" ? "Start daily round" : "Start round");

  const cur = $("current");
  cur.innerHTML = used.length
    ? used.map((i) => `<span class="slot">${letters[i]}</span>`).join("")
    : `<span class="placeholder">${playing ? "Tap letters to build a word" : "Seven letters. How many words can you find?"}</span>`;

  const tiles = $("tiles");
  tiles.innerHTML = "";
  [...letters].forEach((ch, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tile" + (used.includes(i) ? " used" : "");
    b.textContent = ch;
    b.disabled = !playing;
    b.setAttribute("aria-label", `Letter ${ch}`);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); tapTile(i); });
    tiles.appendChild(b);
  });

  $("found-count").textContent = found.length ? `(${found.length})` : "";
  const foundEl = $("found");
  foundEl.innerHTML = found.length
    ? [...found].sort((a, b) => b.length - a.length || a.localeCompare(b))
        .map((w) => `<span class="chip${isPangram(w, letters) ? " pangram" : ""}">${w}<small>${wordScore(w, letters)}</small></span>`)
        .join("")
    : `<span class="found-empty">No words yet.</span>`;

  for (const id of ["shuffle-btn", "clear-btn", "enter-btn"]) $(id).disabled = !playing;
}

// ---------- wiring ----------
$("tab-daily").addEventListener("click", () => { mode = "daily"; setupRound(); });
$("tab-free").addEventListener("click", () => { mode = "free"; setupRound(); });
$("round-len").value = String(prefs.roundLen);
$("round-len").addEventListener("change", (e) => {
  prefs.roundLen = Number(e.target.value);
  save(LS.prefs, prefs);
  if (!playing) { timeLeft = prefs.roundLen; render(); }
});
$("start-btn").addEventListener("click", startRound);
$("shuffle-btn").addEventListener("click", shuffle);
$("clear-btn").addEventListener("click", clearWord);
$("enter-btn").addEventListener("click", submit);
$("again-btn").addEventListener("click", () => { $("over-overlay").hidden = true; if (mode === "free") setupRound(); startRound(); });
$("review-btn").addEventListener("click", () => { $("over-overlay").hidden = true; });
$("share-btn").addEventListener("click", async () => {
  const text = `Anagram Shuffle ${mode === "daily" ? todayStr() : "free play"}: ${score.toLocaleString()} pts, ${found.length} words` +
    (mode === "daily" ? `, streak ${stats.streak}` : "") + ` — ${letters.split("").join(" ")}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); setMessage("Result copied."); $("over-overlay").hidden = true; }
  } catch {}
});

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.querySelector("dialog[open]")) return;
  if (!playing) {
    if (e.key === "Enter" && $("over-overlay").hidden) startRound();
    return;
  }
  if (e.key === "Enter") { e.preventDefault(); submit(); }
  else if (e.key === "Backspace") { e.preventDefault(); backspace(); }
  else if (e.key === " ") { e.preventDefault(); shuffle(); }
  else if (/^[a-zA-Z]$/.test(e.key)) {
    const ch = e.key.toUpperCase();
    const idx = [...letters].findIndex((c, i) => c === ch && !used.includes(i));
    if (idx >= 0) tapTile(idx);
    else { sndBad(); setMessage(`No ${ch} tile left.`, true); }
  }
});

// theme + sound
const THEMES = ["dark", "light", "felt"];
function applyPrefs() {
  document.documentElement.dataset.theme = prefs.theme;
  $("sound-btn").classList.toggle("off", !prefs.sound);
  $("sound-btn").textContent = prefs.sound ? "♪" : "∅";
}
$("theme-btn").addEventListener("click", () => {
  prefs.theme = THEMES[(THEMES.indexOf(prefs.theme) + 1) % THEMES.length];
  save(LS.prefs, prefs); applyPrefs();
});
$("sound-btn").addEventListener("click", () => {
  prefs.sound = !prefs.sound; save(LS.prefs, prefs); applyPrefs(); if (prefs.sound) sndTap();
});

// dialogs
$("rules-btn").addEventListener("click", () => $("rules-dialog").showModal());
$("stats-btn").addEventListener("click", () => {
  const rows = [
    ["Games played", stats.games],
    ["Best score", stats.bestScore.toLocaleString()],
    ["Best word count", stats.bestWords],
    ["Total words found", stats.totalWords.toLocaleString()],
    ["Daily streak", stats.streak],
    ["Dailies completed", stats.dailiesDone],
    ["Best daily score", stats.bestDaily.toLocaleString()],
  ];
  $("stats-body").innerHTML = rows.map(([k, v]) =>
    `<div class="stat-row"><span>${k}</span><strong>${v}</strong></div>`).join("");
  $("stats-dialog").showModal();
});
document.querySelectorAll(".dialog-close").forEach((b) =>
  b.addEventListener("click", () => b.closest("dialog").close()));

// pause timer when tab hidden mid-round (fair clock, saves daily)
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing) { stopTimer(); saveDaily(); }
  else if (!document.hidden && playing && !timer) startTimer();
});

applyPrefs();
setupRound();
