/* ==========================
   Pastel Pink Wordsearch 🤍
   - Tap start cell, then tap end cell
   - Forward-only directions (clean & readable)
   - Saves progress in localStorage
   - ✅ Fresh by default. Resume only with ?resume=1
   ========================== */

const WORDS = [
  "MARIA",
  "IAM",
  "SO",
  "SORRY",
  "IWILL",
  "MAKE",
  "YOU",
  "FEEL",
  "BETTER",
  "AND",
  "THIS",
  "ENDS",
  "HERE",
];

const STORAGE_KEY = "valentine_wordsearch_v1";
const ALLOW_RESUME = new URLSearchParams(window.location.search).has("resume");

const gridEl = document.getElementById("grid");
const wordListEl = document.getElementById("wordList");
const progressEl = document.getElementById("progress");
const resetBtn = document.getElementById("resetBtn");

const modalEl = document.getElementById("modal");
const yesBtn = document.getElementById("yesBtn"); // <a>
const yesMsg = document.getElementById("yesMsg");

let size = 0;
let grid = [];
let placed = [];
let foundWords = new Set();
let foundCells = new Set();

let startCell = null;
let previewCells = [];

/* ✅ FORWARD-ONLY DIRECTIONS (NO REVERSED WORDS) */
const DIRECTIONS = [
  [0, 1],   // right
  [1, 0],   // down
  [1, 1],   // down-right
  [1, -1]   // down-left
];

init();

/* ---------- Init ---------- */

function init() {
  // ✅ only restore progress if you explicitly use ?resume=1
  const saved = ALLOW_RESUME ? loadState() : null;

  size = Math.max(11, Math.min(14, longestWord(WORDS) + 4));
  grid = makeEmptyGrid(size);
  placed = [];

  // ✅ important: reset sets on every init
  foundWords = new Set();
  foundCells = new Set();

  placeAllWords(WORDS);
  fillEmptyWithRandomLetters();

  if (saved && Array.isArray(saved.foundWords)) {
    saved.foundWords.forEach(w => {
      if (WORDS.includes(w)) foundWords.add(w);
    });
  }

  rebuildFoundCellsFromFoundWords();
  renderWordList();
  renderGrid();

  if (foundWords.size === WORDS.length) openModal();
}

/* ---------- Grid ---------- */

function longestWord(words) {
  return Math.max(...words.map(w => w.length));
}

function makeEmptyGrid(n) {
  return Array.from({ length: n }, () => Array(n).fill(""));
}

function placeAllWords(words) {
  [...words].sort((a,b)=>b.length-a.length).forEach(placeWord);
}

function placeWord(word) {
  for (let i = 0; i < 400; i++) {
    const [dr, dc] = DIRECTIONS[randInt(0, DIRECTIONS.length - 1)];
    const r0 = randInt(0, size - 1);
    const c0 = randInt(0, size - 1);

    const r1 = r0 + dr * (word.length - 1);
    const c1 = c0 + dc * (word.length - 1);
    if (!inBounds(r1, c1)) continue;

    let fits = true;
    const cells = [];

    for (let k = 0; k < word.length; k++) {
      const r = r0 + dr * k;
      const c = c0 + dc * k;
      if (grid[r][c] && grid[r][c] !== word[k]) {
        fits = false;
        break;
      }
      cells.push({ r, c });
    }

    if (!fits) continue;

    cells.forEach((p, i) => grid[p.r][p.c] = word[i]);
    placed.push({ word, cells });
    return true;
  }
  return false;
}

function fillEmptyWithRandomLetters() {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      if (!grid[r][c])
        grid[r][c] = A[randInt(0, 25)];
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function inBounds(r, c) {
  return r >= 0 && r < size && c >= 0 && c < size;
}

/* ---------- Render ---------- */

function renderWordList() {
  wordListEl.innerHTML = "";
  WORDS.forEach(w => {
    const li = document.createElement("li");
    li.className = "wordItem" + (foundWords.has(w) ? " found" : "");
    li.innerHTML = `<span>${escapeHtml(w)}</span>
      <small>${foundWords.has(w) ? "Found 🤍" : "Find"}</small>`;
    wordListEl.appendChild(li);
  });
  progressEl.textContent = `${foundWords.size}/${WORDS.length}`;
}

function renderGrid() {
  gridEl.innerHTML = "";
  gridEl.style.gridTemplateColumns = `repeat(${size}, var(--cell))`;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const btn = document.createElement("button");
      btn.className = "cell";
      btn.textContent = grid[r][c];
      btn.dataset.r = r;
      btn.dataset.c = c;
      if (foundCells.has(`${r},${c}`)) btn.classList.add("found");
      btn.addEventListener("click", onCellClick);
      gridEl.appendChild(btn);
    }
  }
}

/* ---------- Interaction ---------- */

function onCellClick(e) {
  const r = +e.currentTarget.dataset.r;
  const c = +e.currentTarget.dataset.c;

  if (foundWords.size === WORDS.length) return;

  if (!startCell) {
    startCell = { r, c };
    clearPreview();
    setCellClass(r, c, "start", true);
    return;
  }

  if (startCell.r === r && startCell.c === c) {
    clearSelection();
    return;
  }

  const line = buildLine(startCell, { r, c });
  if (!line) {
    softShake();
    clearSelection();
    return;
  }

  applyPreview(line);

  const selectedWord = lineToWord(line);
  const match = WORDS.find(w => w === selectedWord);

  if (!match) {
    softShake();
    setTimeout(clearSelection, 140);
    return;
  }

  foundWords.add(match);
  line.forEach(p => foundCells.add(`${p.r},${p.c}`));
  saveState();

  renderWordList();
  renderGrid();

  startCell = null;
  previewCells = [];

  if (foundWords.size === WORDS.length) {
    setTimeout(openModal, 260);
  }
}

function buildLine(a, b) {
  const dr = b.r - a.r;
  const dc = b.c - a.c;

  const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
  const stepC = dc === 0 ? 0 : dc / Math.abs(dc);

  const straight = (dr === 0 && dc !== 0) || (dc === 0 && dr !== 0);
  const diag = Math.abs(dr) === Math.abs(dc);
  if (!straight && !diag) return null;

  const len = Math.max(Math.abs(dr), Math.abs(dc)) + 1;
  const cells = [];

  for (let i = 0; i < len; i++) {
    const rr = a.r + stepR * i;
    const cc = a.c + stepC * i;
    if (!inBounds(rr, cc)) return null;
    cells.push({ r: rr, c: cc });
  }
  return cells;
}

function lineToWord(line) {
  return line.map(p => grid[p.r][p.c]).join("");
}

function applyPreview(line) {
  clearPreview();
  previewCells = line;
  previewCells.forEach(p => setCellClass(p.r, p.c, "preview", true));
  setTimeout(clearPreview, 160);
}

function clearSelection() {
  if (startCell) setCellClass(startCell.r, startCell.c, "start", false);
  startCell = null;
  clearPreview();
}

function clearPreview() {
  previewCells.forEach(p => setCellClass(p.r, p.c, "preview", false));
  previewCells = [];
}

function setCellClass(r, c, cls, add) {
  const el = gridEl.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
  if (!el) return;
  el.classList.toggle(cls, add);
}

function softShake() {
  const wrap = document.querySelector(".gridWrap") || gridEl;
  wrap.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-4px)" },
      { transform: "translateX(4px)" },
      { transform: "translateX(0)" }
    ],
    { duration: 180, easing: "ease-out" }
  );
}

/* ---------- Modal ---------- */

function openModal() {
  modalEl.classList.remove("hidden");
}

/* ✅ LINK click: show message then follow link */
yesBtn.addEventListener("click", (e) => {
  e.preventDefault();
  yesMsg.classList.remove("hidden");

  setTimeout(() => {
    window.open(yesBtn.href, "_blank", "noopener");
  }, 900);
});


/* ---------- Persistence ---------- */

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    foundWords: [...foundWords]
  }));
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function rebuildFoundCellsFromFoundWords() {
  foundCells = new Set();
  placed.forEach(p => {
    if (foundWords.has(p.word))
      p.cells.forEach(c => foundCells.add(`${c.r},${c.c}`));
  });
}

/* ---------- Reset ---------- */

resetBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
});

/* ---------- Utils ---------- */

function escapeHtml(str) {
  return str
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}
