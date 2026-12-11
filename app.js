/* IronLog Offline SQLite Engine + Obsidian & Molten Gold UI */

const DB_STORAGE_KEY = "ironlog_sqlite_v2";
let SQL = null;
let db = null;
let calCursor = new Date();
let selectedCalDate = todayISO();

const CATEGORY_SWATCHES = [
  "#f59e0b", // Molten Gold
  "#ef4444", // Crimson
  "#38bdf8", // Electric Sky
  "#a855f7", // Royal Violet
  "#10b981", // Emerald
  "#f97316", // Burnt Orange
  "#ec4899", // Magenta
  "#eab308", // Bright Yellow
  "#14b8a6", // Teal
  "#6366f1"  // Indigo
];

const DEFAULT_CATEGORIES = [
  { name: "Chest", color: "#ef4444" },
  { name: "Triceps", color: "#f59e0b" },
  { name: "Biceps", color: "#38bdf8" },
  { name: "Back", color: "#10b981" },
  { name: "Shoulders", color: "#a855f7" },
  { name: "Traps", color: "#f97316" },
  { name: "Legs", color: "#ec4899" },
  { name: "Calves", color: "#14b8a6" }
];

const DEFAULT_PRESETS = {
  Chest: [
    "Incline Dumbbell Press",
    "Flat Dumbbell Press",
    "Decline Dumbbell Press",
    "Incline Barbell Press",
    "Flat Barbell Press",
    "Decline Barbell Press",
    "Dumbbell Chest Flies",
    "Incline Dumbbell Flies",
    "Cable Crossover Flies",
    "Close-Grip Bench Press",
    "Chest Dips"
  ],
  Triceps: [
    "Skull Crushers",
    "Rope Pushdown",
    "Straight Bar Pushdown",
    "Overhead Cable Extension",
    "Overhead Dumbbell Extension",
    "Dumbbell Kickbacks",
    "Reverse-Grip Pushdown",
    "Bench / Weighted Dips"
  ],
  Biceps: [
    "Incline Dumbbell Curl",
    "Barbell Curl",
    "EZ-Bar Curl",
    "Alternating Dumbbell Curl",
    "Hammer Curl",
    "Preacher Curl",
    "Cable Curl",
    "Concentration Curl"
  ],
  Back: [
    "Lat Pulldown",
    "Pull-Ups / Chin-Ups",
    "Barbell Bent-Over Row",
    "Single-Arm Dumbbell Row",
    "Seated Cable Row",
    "T-Bar Row",
    "Straight-Arm Pulldown",
    "Deadlift"
  ],
  Shoulders: [
    "Seated Dumbbell Overhead Press",
    "Barbell Overhead Press",
    "Dumbbell Lateral Raises",
    "Cable Lateral Raises",
    "Rear Delt Reverse Fly",
    "Face Pulls",
    "Arnold Press",
    "Front Raises"
  ],
  Traps: [
    "Barbell Shrugs",
    "Dumbbell Shrugs",
    "Farmer's Walk",
    "Upright Row"
  ],
  Legs: [
    "Barbell Back Squat",
    "Leg Press",
    "Romanian Deadlift (RDL)",
    "Leg Extension",
    "Lying / Seated Leg Curl",
    "Bulgarian Split Squat",
    "Walking Lunges"
  ],
  Calves: [
    "Standing Calf Raise",
    "Seated Calf Raise",
    "Leg Press Calf Press"
  ]
};

/* ---------------- Multi-Muscle SVG Anatomy Illustration ---------------- */
function getDominanceSVG(bodyPartsWithColors) {
  const torsoBase = "#26262c";
  let layers = "";

  for (const item of bodyPartsWithColors) {
    const key = item.name.toLowerCase();
    const c = item.color || "#f59e0b";
    if (key.includes("chest")) {
      layers += `<path d="M22 26 Q32 23 42 26 L40 37 Q32 39 24 37 Z" fill="${c}" />`;
    } else if (key.includes("tricep")) {
      layers += `<path d="M13 27 L19 27 L18 42 L12 41 Z" fill="${c}" /><path d="M45 27 L51 27 L52 41 L46 42 Z" fill="${c}" />`;
    } else if (key.includes("bicep")) {
      layers += `<ellipse cx="15.5" cy="34" rx="4.4" ry="7.2" fill="${c}" /><ellipse cx="48.5" cy="34" rx="4.4" ry="7.2" fill="${c}" />`;
    } else if (key.includes("back")) {
      layers += `<path d="M21 24 L43 24 L38 45 L26 45 Z" fill="${c}" opacity="0.88" />`;
    } else if (key.includes("shoulder")) {
      layers += `<circle cx="19" cy="24" r="5.5" fill="${c}" /><circle cx="45" cy="24" r="5.5" fill="${c}" />`;
    } else if (key.includes("trap")) {
      layers += `<polygon points="26,16 38,16 44,23 20,23" fill="${c}" />`;
    } else if (key.includes("leg")) {
      layers += `<path d="M23 47 L31 47 L29 68 L22 68 Z" fill="${c}" /><path d="M33 47 L41 47 L42 68 L35 68 Z" fill="${c}" />`;
    } else if (key.includes("calv")) {
      layers += `<ellipse cx="25.5" cy="76" rx="3.6" ry="7" fill="${c}" /><ellipse cx="38.5" cy="76" rx="3.6" ry="7" fill="${c}" />`;
    } else {
      layers += `<circle cx="32" cy="39" r="7.5" fill="${c}" />`;
    }
  }

  return `
    <svg viewBox="0 0 64 90" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="10" r="6" fill="${torsoBase}" />
      <path d="M20 22 L44 22 L41 47 L23 47 Z" fill="${torsoBase}" />
      <path d="M13 24 L19 24 L17 48 L11 48 Z" fill="${torsoBase}" />
      <path d="M45 24 L51 24 L53 48 L47 48 Z" fill="${torsoBase}" />
      <path d="M23 48 L31 48 L29 84 L22 84 Z" fill="${torsoBase}" />
      <path d="M33 48 L41 48 L42 84 L35 84 Z" fill="${torsoBase}" />
      ${layers}
    </svg>`;
}

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

/* ---------------- IndexedDB Persistence ---------------- */
function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("IronLogIDB_V2", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadSavedDbBytes() {
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction("files", "readonly");
    const req = tx.objectStore("files").get(DB_STORAGE_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function persistDb() {
  if (!db) return;
  const bytes = db.export();
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction("files", "readwrite");
    tx.objectStore("files").put(bytes, DB_STORAGE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ---------------- SQLite Schema & Seed ---------------- */
async function initDatabase() {
  SQL = await initSqlJs({
    locateFile: (file) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/${file}`
  });

  const savedBytes = await loadSavedDbBytes();
  db = savedBytes ? new SQL.Database(new Uint8Array(savedBytes)) : new SQL.Database();

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS body_parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      color TEXT DEFAULT '#f59e0b'
    );
    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      body_part TEXT NOT NULL,
      name TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workouts (
      date TEXT PRIMARY KEY,
      duration_seconds INTEGER DEFAULT 0,
      notes TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS workout_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      body_part TEXT NOT NULL,
      exercise_name TEXT NOT NULL,
      order_index INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL,
      set_number INTEGER NOT NULL,
      weight REAL NOT NULL,
      reps INTEGER NOT NULL,
      FOREIGN KEY(entry_id) REFERENCES workout_entries(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS body_weights (
      date TEXT PRIMARY KEY,
      weight REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS active_timer (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      date TEXT,
      status TEXT DEFAULT 'idle',
      started_at INTEGER DEFAULT 0,
      accumulated_ms INTEGER DEFAULT 0
    );
  `);

  db.run(`INSERT OR IGNORE INTO active_timer (id, status, started_at, accumulated_ms) VALUES (1, 'idle', 0, 0);`);

  const countRes = db.exec(`SELECT COUNT(*) FROM exercises`);
  if (countRes[0].values[0][0] === 0) {
    const insertBP = db.prepare(`INSERT OR IGNORE INTO body_parts (name, color) VALUES (?, ?)`);
    for (const cat of DEFAULT_CATEGORIES) {
      insertBP.run([cat.name, cat.color]);
    }
    insertBP.free();

    const insertEx = db.prepare(`INSERT OR IGNORE INTO exercises (body_part, name) VALUES (?, ?)`);
    for (const [bp, list] of Object.entries(DEFAULT_PRESETS)) {
      for (const ex of list) {
        insertEx.run([bp, ex]);
      }
    }
    insertEx.free();
  }

  await persistDb();
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] || null;
}

function getSetting(key, fallback) {
  const row = queryOne(`SELECT value FROM settings WHERE key = ?`, [key]);
  return row ? row.value : fallback;
}

async function setSetting(key, value) {
  db.run(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`, [key, String(value)]);
  await persistDb();
}

function getCategoryColorMap() {
  const rows = queryAll(`SELECT name, color FROM body_parts`);
  const map = {};
  for (const r of rows) map[r.name] = r.color || "#f59e0b";
  return map;
}

/* ---------------- Timer Engine + Radial Ring ---------------- */
function getTimerState() {
  return queryOne(`SELECT * FROM active_timer WHERE id = 1`);
}

function getElapsedMs(t) {
  if (!t || t.status === "idle") return 0;
  if (t.status === "paused") return t.accumulated_ms;
  return t.accumulated_ms + (Date.now() - t.started_at);
}

function formatHMS(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function renderTimerUI() {
  const t = getTimerState();
  const elapsed = getElapsedMs(t);
  document.getElementById("timerClock").textContent = formatHMS(elapsed);

  // 60-minute loop on radial SVG ring (circumference = 144.5)
  const ring = document.getElementById("timerRingProgress");
  const pct = Math.min(1, (elapsed / 1000) / 3600);
  ring.style.strokeDashoffset = String(144.5 * (1 - pct));

  const statusText = document.getElementById("timerStatusText");
  const btnStart = document.getElementById("btnStartTimer");
  const btnPause = document.getElementById("btnPauseTimer");
  const btnStop = document.getElementById("btnStopTimer");

  if (t.status === "idle") {
    statusText.textContent = "SESSION READY";
    btnStart.style.display = "inline-flex";
    btnStart.textContent = "▶ Begin Workout";
    btnPause.style.display = "none";
    btnStop.style.display = "none";
  } else if (t.status === "running") {
    statusText.textContent = `ACTIVE SESSION • ${t.date}`;
    btnStart.style.display = "none";
    btnPause.style.display = "inline-flex";
    btnStop.style.display = "inline-flex";
  } else if (t.status === "paused") {
    statusText.textContent = `PAUSED • ${t.date}`;
    btnStart.style.display = "inline-flex";
    btnStart.textContent = "▶ Resume";
    btnPause.style.display = "none";
    btnStop.style.display = "inline-flex";
  }
}

async function startOrResumeTimer() {
  const t = getTimerState();
  const activeDate = document.getElementById("activeDateInput").value || todayISO();
  if (t.status === "idle") {
    db.run(`UPDATE active_timer SET date = ?, status = 'running', started_at = ?, accumulated_ms = 0 WHERE id = 1`, [
      activeDate,
      Date.now()
    ]);
  } else if (t.status === "paused") {
    db.run(`UPDATE active_timer SET status = 'running', started_at = ? WHERE id = 1`, [Date.now()]);
  }
  await persistDb();
  renderTimerUI();
}

async function pauseTimer() {
  const t = getTimerState();
  if (t.status !== "running") return;
  db.run(`UPDATE active_timer SET status = 'paused', started_at = 0, accumulated_ms = ? WHERE id = 1`, [
    getElapsedMs(t)
  ]);
  await persistDb();
  renderTimerUI();
}

async function stopAndSaveTimer() {
  const t = getTimerState();
  if (t.status === "idle") return;
  const totalSec = Math.round(getElapsedMs(t) / 1000);
  const targetDate = t.date || document.getElementById("activeDateInput").value || todayISO();

  db.run(`INSERT OR IGNORE INTO workouts (date, duration_seconds) VALUES (?, 0)`, [targetDate]);
  db.run(`UPDATE workouts SET duration_seconds = duration_seconds + ? WHERE date = ?`, [totalSec, targetDate]);
  db.run(`UPDATE active_timer SET status = 'idle', started_at = 0, accumulated_ms = 0, date = NULL WHERE id = 1`);

  await persistDb();
  renderTimerUI();
  renderAllViews();
}

/* ---------------- Today's Dominance Banner (Ranked by Volume & Variations) ---------------- */
function renderDominanceBanner(containerId, dateStr) {
  const container = document.getElementById(containerId);
  const unit = getSetting("unit", "kg");
  const colorMap = getCategoryColorMap();

  const stats = queryAll(
    `SELECT we.body_part,
            COUNT(DISTINCT we.exercise_name) AS variations,
            COUNT(s.id) AS sets_count,
            COALESCE(SUM(s.weight * s.reps), 0) AS volume
     FROM workout_entries we
     LEFT JOIN sets s ON s.entry_id = we.id
     WHERE we.date = ?
     GROUP BY we.body_part
     ORDER BY volume DESC, variations DESC`,
    [dateStr]
  );

  if (!stats.length) {
    container.innerHTML = "";
    return;
  }

  // Highlight muscles with highest volume OR >2 variations
  const topVolume = stats[0].volume;
  const dominant = stats.filter(
    (s, idx) => idx === 0 || s.variations > 2 || (topVolume > 0 && s.volume >= topVolume * 0.65)
  );

  const headline = dominant.map((d) => d.body_part).join(" & ");
  const svgTargets = dominant.map((d) => ({
    name: d.body_part,
    color: colorMap[d.body_part] || "#f59e0b"
  }));

  const chipsHtml = stats
    .map((s) => {
      const c = colorMap[s.body_part] || "#f59e0b";
      const overloadTag = s.variations > 2 ? " • 🔥 3+ VAR" : "";
      return `<span class="dom-chip" style="border-color:${c}; color:${c};">
        ${escapeHtml(s.body_part)}: ${Math.round(s.volume).toLocaleString()} ${unit} (${s.variations} var${overloadTag})
      </span>`;
    })
    .join("");

  container.innerHTML = `
    <div class="dominance-card">
      <div>
        <div class="dom-eyebrow">TODAY'S DOMINANCE (BY VOLUME)</div>
        <div class="dom-title">${escapeHtml(headline)}</div>
        <div class="dom-chips">${chipsHtml}</div>
      </div>
      <div class="dominance-svg-box">${getDominanceSVG(svgTargets)}</div>
    </div>`;
}

/* ---------------- Searchable Exercise Combobox ---------------- */
function renderExerciseDropdown(filterText = "") {
  const dropdown = document.getElementById("exerciseDropdown");
  const q = filterText.trim().toLowerCase();
  const colorMap = getCategoryColorMap();
  const exercises = queryAll(`SELECT body_part, name FROM exercises ORDER BY body_part ASC, name ASC`);

  const filtered = q
    ? exercises.filter((e) => e.name.toLowerCase().includes(q) || e.body_part.toLowerCase().includes(q))
    : exercises;

  const grouped = {};
  for (const item of filtered) {
    if (!grouped[item.body_part]) grouped[item.body_part] = [];
    grouped[item.body_part].push(item.name);
  }

  let html = "";
  for (const [bp, names] of Object.entries(grouped)) {
    const c = colorMap[bp] || "#f59e0b";
    html += `
      <div class="combo-group-label" style="color:${c};">
        <span class="color-dot" style="background:${c};"></span>
        ${escapeHtml(bp)}
      </div>`;
    for (const name of names) {
      html += `
        <div class="combo-item" data-bp="${escapeHtml(bp)}" data-name="${escapeHtml(name)}">
          <span>${escapeHtml(name)}</span>
          <span class="muted">+ Add</span>
        </div>`;
    }
  }

  const exactMatch = exercises.some((e) => e.name.toLowerCase() === q);
  if (q && !exactMatch) {
    const bodyParts = queryAll(`SELECT name FROM body_parts ORDER BY name ASC`);
    const bpOptions = bodyParts
      .map((b) => `<option value="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`)
      .join("");
    html += `
      <div class="combo-create-box">
        <div style="font-size:0.84rem; font-weight:800;">Create "${escapeHtml(filterText.trim())}"</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <select id="inlineNewExBodyPart" style="flex:1;">${bpOptions}</select>
          <button id="btnInlineCreateEx" class="primary sm" type="button">Save & Add</button>
        </div>
      </div>`;
  }

  dropdown.innerHTML = html || `<div class="combo-create-box muted">Type an exercise name to search or create...</div>`;
  dropdown.classList.add("open");

  dropdown.querySelectorAll(".combo-item").forEach((el) => {
    el.addEventListener("click", () => {
      addExerciseToDay(el.dataset.bp, el.dataset.name);
      dropdown.classList.remove("open");
      document.getElementById("exerciseSearchInput").value = "";
    });
  });

  const btnCreate = document.getElementById("btnInlineCreateEx");
  if (btnCreate) {
    btnCreate.addEventListener("click", async () => {
      const bp = document.getElementById("inlineNewExBodyPart").value;
      const cleanName = filterText.trim();
      if (!cleanName || !bp) return;
      db.run(`INSERT OR IGNORE INTO exercises (body_part, name) VALUES (?, ?)`, [bp, cleanName]);
      await addExerciseToDay(bp, cleanName);
      dropdown.classList.remove("open");
      document.getElementById("exerciseSearchInput").value = "";
    });
  }
}

async function addExerciseToDay(bodyPart, exerciseName) {
  const dateStr = document.getElementById("activeDateInput").value || todayISO();
  db.run(`INSERT OR IGNORE INTO workouts (date, duration_seconds) VALUES (?, 0)`, [dateStr]);

  const countRow = queryOne(`SELECT COUNT(*) AS c FROM workout_entries WHERE date = ?`, [dateStr]);
  db.run(`INSERT INTO workout_entries (date, body_part, exercise_name, order_index) VALUES (?, ?, ?, ?)`, [
    dateStr,
    bodyPart,
    exerciseName,
    countRow ? countRow.c : 0
  ]);

  const prevEntry = queryOne(
    `SELECT id, date FROM workout_entries WHERE exercise_name = ? AND date < ? ORDER BY date DESC, id DESC LIMIT 1`,
    [exerciseName, dateStr]
  );
  const banner = document.getElementById("lastSessionBanner");
  if (prevEntry) {
    const prevSets = queryAll(`SELECT weight, reps FROM sets WHERE entry_id = ? ORDER BY set_number ASC`, [prevEntry.id]);
    const unit = getSetting("unit", "kg");
    banner.textContent = prevSets.length
      ? `Last (${prevEntry.date}): ${prevSets.map((s) => `${s.weight}${unit}×${s.reps}`).join(", ")}`
      : "";
  } else {
    banner.textContent = `First time logging ${exerciseName} — set your baseline!`;
  }

  await persistDb();
  renderLogView();
}

/* ---------------- Grouped Exercise Cards (Collapsed by Default) ---------------- */
function renderLogView(expandedEntryId = null) {
  const dateStr = document.getElementById("activeDateInput").value || todayISO();
  const unit = getSetting("unit", "kg");
  const colorMap = getCategoryColorMap();

  document.getElementById("logDateLabel").textContent = dateStr === todayISO() ? `Today (${dateStr})` : dateStr;
  renderDominanceBanner("dominanceContainer", dateStr);

  const entries = queryAll(
    `SELECT * FROM workout_entries WHERE date = ? ORDER BY order_index ASC, id ASC`,
    [dateStr]
  );
  document.getElementById("exerciseCount").textContent = entries.length;

  const groupedContainer = document.getElementById("loggedExercisesGrouped");
  if (!entries.length) {
    groupedContainer.innerHTML = `
      <div class="card muted" style="text-align:center; padding:22px;">
        No exercises logged for ${dateStr}. Search above or tap <strong>+ Exercise / Category</strong>.
      </div>`;
    document.getElementById("daySummaryStats").textContent = `0 sets • 0 ${unit} vol`;
    return;
  }

  // Group entries by body_part
  const groups = {};
  for (const e of entries) {
    if (!groups[e.body_part]) groups[e.body_part] = [];
    groups[e.body_part].push(e);
  }

  let daySets = 0;
  let dayVol = 0;

  groupedContainer.innerHTML = Object.entries(groups)
    .map(([bp, bpEntries]) => {
      const catColor = colorMap[bp] || "#f59e0b";
      let groupVol = 0;

      const cardsHtml = bpEntries
        .map((entry) => {
          const sets = queryAll(`SELECT * FROM sets WHERE entry_id = ? ORDER BY set_number ASC, id ASC`, [entry.id]);
          daySets += sets.length;
          const vol = sets.reduce((acc, s) => acc + s.weight * s.reps, 0);
          dayVol += vol;
          groupVol += vol;

          const topSet = sets.reduce(
            (best, s) => (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best),
            null
          );

          // Check if top weight beats prior sessions (PR badge)
          const priorMaxRow = queryOne(
            `SELECT MAX(s.weight) AS max_w
             FROM sets s
             JOIN workout_entries we ON s.entry_id = we.id
             WHERE we.exercise_name = ? AND we.date < ?`,
            [entry.exercise_name, dateStr]
          );
          const isPR = topSet && priorMaxRow && priorMaxRow.max_w !== null && topSet.weight > priorMaxRow.max_w;

          const summaryText = sets.length
            ? `${sets.length} SET${sets.length > 1 ? "S" : ""} • TOP: ${topSet.weight} ${unit} × ${topSet.reps} • VOL: ${Math.round(vol)} ${unit}`
            : `0 sets logged — tap to add sets`;

          const defaultWeight = topSet ? topSet.weight : 20;
          const defaultReps = topSet ? topSet.reps : 10;

          const setsHtml = sets
            .map(
              (s, idx) => `
              <div class="set-row">
                <div class="set-num">#${idx + 1}</div>
                <input type="number" step="0.5" value="${s.weight}" data-set-id="${s.id}" data-field="weight" />
                <input type="number" step="1" value="${s.reps}" data-set-id="${s.id}" data-field="reps" />
                <button class="danger sm btn-del-set" data-set-id="${s.id}">✕</button>
              </div>`
            )
            .join("");

          const isExpanded = expandedEntryId && Number(expandedEntryId) === entry.id;

          return `
            <div class="exercise-item ${isPR ? "pr-highlight" : ""} ${isExpanded ? "expanded" : ""}"
                 data-entry-id="${entry.id}"
                 style="border-left-color:${catColor};">
              <div class="exercise-summary">
                <div>
                  <div class="exercise-name">
                    ${escapeHtml(entry.exercise_name)}
                    ${isPR ? `<span class="pr-crown">👑 PR</span>` : ""}
                  </div>
                  <div class="exercise-meta">${summaryText}</div>
                </div>
                <span class="chevron">▼</span>
              </div>
              <div class="exercise-body">
                ${setsHtml}
                <div class="plate-stepper-panel">
                  <div class="stepper-group">
                    <button type="button" class="plate-btn btn-step-w" data-delta="-2.5">-2.5</button>
                    <input type="number" step="0.5" class="stepper-input new-set-weight" value="${defaultWeight}" />
                    <button type="button" class="plate-btn btn-step-w" data-delta="2.5">+2.5</button>
                  </div>
                  <div class="stepper-group">
                    <button type="button" class="plate-btn btn-step-r" data-delta="-1">-1</button>
                    <input type="number" step="1" class="stepper-input new-set-reps" value="${defaultReps}" />
                    <button type="button" class="plate-btn btn-step-r" data-delta="1">+1</button>
                  </div>
                  <button type="button" class="primary sm btn-add-set" data-entry-id="${entry.id}">✓ Log Set</button>
                </div>
                <div style="margin-top:10px; display:flex; justify-content:flex-end;">
                  <button type="button" class="danger sm btn-del-entry" data-entry-id="${entry.id}">Remove Exercise</button>
                </div>
              </div>
            </div>`;
        })
        .join("");

      return `
        <div class="category-group-block" style="border-color:${catColor}55;">
          <div class="category-group-header">
            <span class="cat-badge" style="color:${catColor}; background:${catColor}1a;">
              <span class="color-dot" style="background:${catColor};"></span>
              ${escapeHtml(bp)} (${bpEntries.length})
            </span>
            <span class="muted">${Math.round(groupVol).toLocaleString()} ${unit} vol</span>
          </div>
          <div class="category-group-body">${cardsHtml}</div>
        </div>`;
    })
    .join("");

  document.getElementById("daySummaryStats").textContent = `${daySets} sets • ${Math.round(dayVol).toLocaleString()} ${unit} vol`;

  // Accordion toggle
  groupedContainer.querySelectorAll(".exercise-summary").forEach((header) => {
    header.addEventListener("click", () => header.parentElement.classList.toggle("expanded"));
  });

  // Plate steppers (-2.5 / +2.5 and -1 / +1)
  groupedContainer.querySelectorAll(".btn-step-w").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inp = btn.parentElement.querySelector(".new-set-weight");
      const next = Math.max(0, (parseFloat(inp.value) || 0) + parseFloat(btn.dataset.delta));
      inp.value = next;
    });
  });
  groupedContainer.querySelectorAll(".btn-step-r").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inp = btn.parentElement.querySelector(".new-set-reps");
      const next = Math.max(1, (parseInt(inp.value, 10) || 0) + parseInt(btn.dataset.delta, 10));
      inp.value = next;
    });
  });

  // Log Set
  groupedContainer.querySelectorAll(".btn-add-set").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const entryId = Number(btn.dataset.entryId);
      const panel = btn.closest(".plate-stepper-panel");
      const w = parseFloat(panel.querySelector(".new-set-weight").value);
      const r = parseInt(panel.querySelector(".new-set-reps").value, 10);
      if (isNaN(w) || isNaN(r) || r <= 0) return;

      const countRow = queryOne(`SELECT COUNT(*) AS c FROM sets WHERE entry_id = ?`, [entryId]);
      db.run(`INSERT INTO sets (entry_id, set_number, weight, reps) VALUES (?, ?, ?, ?)`, [
        entryId,
        (countRow ? countRow.c : 0) + 1,
        w,
        r
      ]);
      await persistDb();
      renderLogView(entryId);
    });
  });

  // Inline Edit Set
  groupedContainer.querySelectorAll(".set-row input").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const setId = Number(inp.dataset.setId);
      const field = inp.dataset.field;
      const val = field === "weight" ? parseFloat(inp.value) : parseInt(inp.value, 10);
      if (isNaN(val)) return;
      db.run(`UPDATE sets SET ${field} = ? WHERE id = ?`, [val, setId]);
      await persistDb();
    });
  });

  // Delete Set
  groupedContainer.querySelectorAll(".btn-del-set").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const setId = Number(btn.dataset.setId);
      const entryId = btn.closest(".exercise-item").dataset.entryId;
      db.run(`DELETE FROM sets WHERE id = ?`, [setId]);
      await persistDb();
      renderLogView(entryId);
    });
  });

  // Delete Exercise
  groupedContainer.querySelectorAll(".btn-del-entry").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const entryId = Number(btn.dataset.entryId);
      db.run(`DELETE FROM sets WHERE entry_id = ?`, [entryId]);
      db.run(`DELETE FROM workout_entries WHERE id = ?`, [entryId]);
      await persistDb();
      renderLogView();
    });
  });
}

/* ---------------- Exercise & Category Manager Modal ---------------- */
function openCatalogModal() {
  const cats = queryAll(`SELECT name, color FROM body_parts ORDER BY name ASC`);
  const exercises = queryAll(`SELECT id, body_part, name FROM exercises ORDER BY name ASC`);

  const catOptions = cats
    .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`)
    .join("");
  document.getElementById("modalNewExCategory").innerHTML = catOptions;
  document.getElementById("modalReassignCatSelect").innerHTML = catOptions;

  document.getElementById("modalReassignExSelect").innerHTML = exercises
    .map((e) => `<option value="${e.id}">${escapeHtml(e.name)} (${escapeHtml(e.body_part)})</option>`)
    .join("");

  // Swatch buttons for new category
  const swatchWrap = document.getElementById("newCatSwatches");
  swatchWrap.innerHTML = CATEGORY_SWATCHES.map(
    (hex) => `<button type="button" class="swatch-btn" data-hex="${hex}" style="background:${hex};"></button>`
  ).join("");
  swatchWrap.querySelectorAll(".swatch-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.getElementById("modalNewCatColor").value = b.dataset.hex;
    });
  });

  // Existing category color editors
  const listEl = document.getElementById("modalCategoryColorList");
  listEl.innerHTML = cats
    .map(
      (c) => `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
        <span style="font-weight:700; color:${c.color};">${escapeHtml(c.name)}</span>
        <input type="color" class="cat-color-updater" data-cat="${escapeHtml(c.name)}" value="${c.color}" style="width:48px; height:30px; padding:2px;" />
      </div>`
    )
    .join("");

  listEl.querySelectorAll(".cat-color-updater").forEach((inp) => {
    inp.addEventListener("change", async () => {
      db.run(`UPDATE body_parts SET color = ? WHERE name = ?`, [inp.value, inp.dataset.cat]);
      await persistDb();
      openCatalogModal();
      renderAllViews();
    });
  });

  document.getElementById("catalogModal").classList.add("open");
}

/* ---------------- Calendar & History View ---------------- */
function renderCalendarView() {
  const year = calCursor.getFullYear();
  const month = calCursor.getMonth();
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  document.getElementById("calMonthLabel").textContent = `${monthNames[month]} ${year}`;

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;

  const activeRows = queryAll(
    `SELECT DISTINCT date FROM workout_entries WHERE date LIKE ?
     UNION SELECT DISTINCT date FROM workouts WHERE date LIKE ? AND duration_seconds > 0`,
    [`${prefix}%`, `${prefix}%`]
  );
  const workoutDays = new Set(activeRows.map((r) => r.date));

  const dows = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let html = dows.map((d) => `<div class="cal-dow">${d}</div>`).join("");
  for (let i = 0; i < firstDay; i++) html += `<div class="cal-day empty"></div>`;

  const today = todayISO();
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${prefix}-${String(d).padStart(2, "0")}`;
    const hasWorkout = workoutDays.has(iso);
    const classes = ["cal-day", iso === today ? "today" : "", iso === selectedCalDate ? "selected" : ""].join(" ");
    html += `
      <div class="${classes}" data-date="${iso}">
        <span>${d}</span>
        ${hasWorkout ? `<span class="cal-dot"></span>` : ""}
      </div>`;
  }

  const grid = document.getElementById("calGrid");
  grid.innerHTML = html;
  grid.querySelectorAll(".cal-day[data-date]").forEach((cell) => {
    cell.addEventListener("click", () => {
      selectedCalDate = cell.dataset.date;
      renderCalendarView();
    });
  });

  renderCalendarDayDetail(selectedCalDate);
}

function renderCalendarDayDetail(dateStr) {
  const unit = getSetting("unit", "kg");
  const colorMap = getCategoryColorMap();
  document.getElementById("calSelectedTitle").textContent = `History: ${dateStr}`;
  renderDominanceBanner("calDominanceContainer", dateStr);

  const wRow = queryOne(`SELECT duration_seconds FROM workouts WHERE date = ?`, [dateStr]);
  const bwRow = queryOne(`SELECT weight FROM body_weights WHERE date = ?`, [dateStr]);
  const durStr = wRow && wRow.duration_seconds ? formatHMS(wRow.duration_seconds * 1000) : "No timer saved";
  const bwStr = bwRow ? ` • Body Weight: ${bwRow.weight} ${unit}` : "";
  document.getElementById("calDayMeta").textContent = `Duration: ${durStr}${bwStr}`;

  const entries = queryAll(`SELECT * FROM workout_entries WHERE date = ? ORDER BY order_index ASC, id ASC`, [dateStr]);
  const box = document.getElementById("calDayExercises");
  if (!entries.length) {
    box.innerHTML = `<div class="muted">No exercises recorded on ${dateStr}.</div>`;
    return;
  }

  box.innerHTML = entries
    .map((e) => {
      const c = colorMap[e.body_part] || "#f59e0b";
      const sets = queryAll(`SELECT weight, reps FROM sets WHERE entry_id = ? ORDER BY set_number ASC`, [e.id]);
      const summary = sets.length ? sets.map((s) => `${s.weight}${unit} × ${s.reps}`).join(" | ") : "No sets recorded";
      return `
        <div class="exercise-item" style="border-left-color:${c}; margin-bottom:8px;">
          <div class="exercise-summary">
            <div>
              <div class="exercise-name">${escapeHtml(e.exercise_name)} <span class="pill-tag" style="color:${c}; border-color:${c};">${escapeHtml(e.body_part)}</span></div>
              <div class="exercise-meta">${sets.length} sets (tap to expand)</div>
            </div>
            <span class="chevron">▼</span>
          </div>
          <div class="exercise-body">
            <div style="font-size:0.9rem;">${summary}</div>
          </div>
        </div>`;
    })
    .join("");

  box.querySelectorAll(".exercise-summary").forEach((h) => {
    h.addEventListener("click", () => h.parentElement.classList.toggle("expanded"));
  });
}

/* ---------------- Reports & Export ---------------- */
function getPeriodStartDate(period) {
  const d = new Date();
  if (period === "weekly") d.setDate(d.getDate() - 7);
  else if (period === "monthly") d.setDate(d.getDate() - 30);
  else d.setDate(d.getDate() - 365);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

function renderReportsView() {
  const period = document.getElementById("reportPeriodSelect").value;
  const startDate = getPeriodStartDate(period);
  const unit = getSetting("unit", "kg");
  const colorMap = getCategoryColorMap();

  const sessionRow = queryOne(`SELECT COUNT(DISTINCT date) AS sessions FROM workout_entries WHERE date >= ?`, [startDate]);
  const durRow = queryOne(`SELECT COALESCE(SUM(duration_seconds), 0) AS total_sec FROM workouts WHERE date >= ?`, [startDate]);
  const volRow = queryOne(
    `SELECT COUNT(s.id) AS total_sets, COALESCE(SUM(s.weight * s.reps), 0) AS total_vol
     FROM sets s JOIN workout_entries we ON s.entry_id = we.id WHERE we.date >= ?`,
    [startDate]
  );

  document.getElementById("reportKpis").innerHTML = `
    <div class="kpi-box"><div class="kpi-val">${sessionRow ? sessionRow.sessions : 0}</div><div class="kpi-lbl">Workouts Completed</div></div>
    <div class="kpi-box"><div class="kpi-val">${((durRow ? durRow.total_sec : 0) / 3600).toFixed(1)} hrs</div><div class="kpi-lbl">Active Gym Time</div></div>
    <div class="kpi-box"><div class="kpi-val">${volRow ? volRow.total_sets : 0}</div><div class="kpi-lbl">Total Working Sets</div></div>
    <div class="kpi-box"><div class="kpi-val">${Math.round(volRow ? volRow.total_vol : 0).toLocaleString()} ${unit}</div><div class="kpi-lbl">Total Volume Lifted</div></div>
  `;

  const bpStats = queryAll(
    `SELECT we.body_part,
            COUNT(DISTINCT we.date) AS sessions,
            COUNT(DISTINCT we.exercise_name) AS variations,
            COUNT(s.id) AS sets_count,
            COALESCE(SUM(s.weight * s.reps), 0) AS volume
     FROM workout_entries we
     LEFT JOIN sets s ON s.entry_id = we.id
     WHERE we.date >= ?
     GROUP BY we.body_part
     ORDER BY volume DESC`,
    [startDate]
  );

  document.getElementById("reportBodyPartTable").innerHTML = bpStats.length
    ? bpStats
        .map((b) => {
          const c = colorMap[b.body_part] || "#f59e0b";
          return `
            <tr>
              <td><strong style="color:${c};">● ${escapeHtml(b.body_part)}</strong></td>
              <td>${b.sessions}</td>
              <td>${b.variations}</td>
              <td>${b.sets_count}</td>
              <td>${Math.round(b.volume).toLocaleString()} ${unit}</td>
            </tr>`;
        })
        .join("")
    : `<tr><td colspan="5" class="muted">No workouts in this period yet.</td></tr>`;

  const prRows = queryAll(
    `SELECT we.exercise_name,
            MAX(s.weight) AS max_weight,
            MAX(s.weight * (1.0 + s.reps / 30.0)) AS est_1rm,
            COUNT(s.id) AS total_sets
     FROM sets s JOIN workout_entries we ON s.entry_id = we.id
     WHERE we.date >= ?
     GROUP BY we.exercise_name
     ORDER BY max_weight DESC`,
    [startDate]
  );

  document.getElementById("reportPrTable").innerHTML = prRows.length
    ? prRows
        .map(
          (p) => `
          <tr>
            <td><strong>${escapeHtml(p.exercise_name)}</strong></td>
            <td>${p.max_weight} ${unit}</td>
            <td>${Math.round(p.est_1rm)} ${unit}</td>
            <td>${p.total_sets}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4" class="muted">Log sets to see PRs & 1RM estimates.</td></tr>`;
}

function exportReportCSV() {
  const period = document.getElementById("reportPeriodSelect").value;
  const startDate = getPeriodStartDate(period);
  const rows = queryAll(
    `SELECT we.date, w.duration_seconds, we.body_part, we.exercise_name, s.set_number, s.weight, s.reps
     FROM workout_entries we
     LEFT JOIN workouts w ON w.date = we.date
     LEFT JOIN sets s ON s.entry_id = we.id
     WHERE we.date >= ?
     ORDER BY we.date DESC, we.id ASC, s.set_number ASC`,
    [startDate]
  );

  const header = ["Date", "WorkoutDurationSec", "BodyPart", "Exercise", "SetNumber", "Weight", "Reps"];
  const csv = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.date,
        r.duration_seconds || 0,
        `"${(r.body_part || "").replace(/"/g, '""')}"`,
        `"${(r.exercise_name || "").replace(/"/g, '""')}"`,
        r.set_number || "",
        r.weight || "",
        r.reps || ""
      ].join(",")
    )
  ].join("\n");

  downloadBlob(new Blob([csv], { type: "text/csv" }), `ironlog_${period}_report_${todayISO()}.csv`);
}

/* ---------------- Body Weight Tracker ---------------- */
function renderWeightView() {
  const unit = getSetting("unit", "kg");
  const rows = queryAll(`SELECT date, weight FROM body_weights ORDER BY date ASC`);
  const deltaBadge = document.getElementById("weightDeltaBadge");

  if (rows.length >= 2) {
    const diff = (rows[rows.length - 1].weight - rows[0].weight).toFixed(1);
    deltaBadge.textContent = `${diff > 0 ? "+" : ""}${diff} ${unit} overall`;
  } else if (rows.length === 1) {
    deltaBadge.textContent = `Current: ${rows[0].weight} ${unit}`;
  } else {
    deltaBadge.textContent = "No entries";
  }

  const canvas = document.getElementById("weightChart");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (rows.length >= 2) {
    const weights = rows.map((r) => r.weight);
    const minW = Math.min(...weights) - 1;
    const maxW = Math.max(...weights) + 1;
    const pad = 24;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;

    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    rows.forEach((r, idx) => {
      const x = pad + (idx / (rows.length - 1)) * w;
      const y = pad + h - ((r.weight - minW) / (maxW - minW || 1)) * h;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  } else {
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "14px sans-serif";
    ctx.fillText("Log at least 2 body weight entries to plot trend curve.", 20, 90);
  }

  document.getElementById("weightHistoryList").innerHTML = [...rows]
    .reverse()
    .slice(0, 10)
    .map(
      (r) => `
      <div style="display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid var(--border);">
        <span>${r.date}</span>
        <strong>${r.weight} ${unit}</strong>
      </div>`
    )
    .join("");
}

/* ---------------- Helpers & Initialization ---------------- */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderAllViews() {
  renderLogView();
  renderCalendarView();
  renderReportsView();
  renderWeightView();
}

window.addEventListener("DOMContentLoaded", async () => {
  await initDatabase();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  const savedTheme = getSetting("theme", "gold");
  document.documentElement.setAttribute("data-theme", savedTheme);
  document.getElementById("themeSelect").value = savedTheme;

  const savedUnit = getSetting("unit", "kg");
  document.getElementById("unitSelect").value = savedUnit;

  const dateInput = document.getElementById("activeDateInput");
  dateInput.value = todayISO();
  dateInput.addEventListener("change", () => renderLogView());

  document.getElementById("themeSelect").addEventListener("change", async (e) => {
    document.documentElement.setAttribute("data-theme", e.target.value);
    await setSetting("theme", e.target.value);
    renderWeightView();
  });

  document.getElementById("unitSelect").addEventListener("change", async (e) => {
    await setSetting("unit", e.target.value);
    renderAllViews();
  });

  // Timer
  document.getElementById("btnStartTimer").addEventListener("click", startOrResumeTimer);
  document.getElementById("btnPauseTimer").addEventListener("click", pauseTimer);
  document.getElementById("btnStopTimer").addEventListener("click", stopAndSaveTimer);
  renderTimerUI();
  setInterval(renderTimerUI, 1000);

  // Catalog Modal Listeners
  document.getElementById("btnOpenCatalogModal").addEventListener("click", openCatalogModal);
  document.getElementById("btnCloseCatalogModal").addEventListener("click", () => {
    document.getElementById("catalogModal").classList.remove("open");
  });

  document.getElementById("btnModalSaveEx").addEventListener("click", async () => {
    const name = document.getElementById("modalNewExName").value.trim();
    const bp = document.getElementById("modalNewExCategory").value;
    if (!name || !bp) return;
    db.run(`INSERT OR IGNORE INTO exercises (body_part, name) VALUES (?, ?)`, [bp, name]);
    await addExerciseToDay(bp, name);
    document.getElementById("modalNewExName").value = "";
    document.getElementById("catalogModal").classList.remove("open");
  });

  document.getElementById("btnModalSaveCat").addEventListener("click", async () => {
    const name = document.getElementById("modalNewCatName").value.trim();
    const color = document.getElementById("modalNewCatColor").value || "#f59e0b";
    if (!name) return;
    db.run(`INSERT OR REPLACE INTO body_parts (name, color) VALUES (?, ?)`, [name, color]);
    await persistDb();
    document.getElementById("modalNewCatName").value = "";
    openCatalogModal();
    renderAllViews();
  });

  document.getElementById("btnModalReassignSave").addEventListener("click", async () => {
    const exId = Number(document.getElementById("modalReassignExSelect").value);
    const newCat = document.getElementById("modalReassignCatSelect").value;
    if (!exId || !newCat) return;
    const exRow = queryOne(`SELECT name FROM exercises WHERE id = ?`, [exId]);
    db.run(`UPDATE exercises SET body_part = ? WHERE id = ?`, [newCat, exId]);
    if (exRow) {
      db.run(`UPDATE workout_entries SET body_part = ? WHERE exercise_name = ?`, [newCat, exRow.name]);
    }
    await persistDb();
    openCatalogModal();
    renderAllViews();
  });

  // Searchable Combobox
  const searchInput = document.getElementById("exerciseSearchInput");
  searchInput.addEventListener("focus", () => renderExerciseDropdown(searchInput.value));
  searchInput.addEventListener("input", () => renderExerciseDropdown(searchInput.value));
  document.addEventListener("click", (e) => {
    if (!document.getElementById("exerciseCombobox").contains(e.target)) {
      document.getElementById("exerciseDropdown").classList.remove("open");
    }
  });

  // Calendar
  document.getElementById("btnPrevMonth").addEventListener("click", () => {
    calCursor.setMonth(calCursor.getMonth() - 1);
    renderCalendarView();
  });
  document.getElementById("btnNextMonth").addEventListener("click", () => {
    calCursor.setMonth(calCursor.getMonth() + 1);
    renderCalendarView();
  });
  document.getElementById("btnJumpToDate").addEventListener("click", () => {
    document.getElementById("activeDateInput").value = selectedCalDate;
    switchTab("view-log");
    renderLogView();
  });

  // Reports
  document.getElementById("reportPeriodSelect").addEventListener("change", renderReportsView);
  document.getElementById("btnExportCSV").addEventListener("click", exportReportCSV);
  document.getElementById("btnPrintReport").addEventListener("click", () => window.print());

  // Weight
  document.getElementById("btnLogWeight").addEventListener("click", async () => {
    const w = parseFloat(document.getElementById("weightInput").value);
    if (isNaN(w) || w <= 0) return;
    const d = document.getElementById("activeDateInput").value || todayISO();
    db.run(`INSERT OR REPLACE INTO body_weights (date, weight) VALUES (?, ?)`, [d, w]);
    await persistDb();
    document.getElementById("weightInput").value = "";
    renderWeightView();
    renderCalendarView();
  });

  // SQLite Export/Import
  document.getElementById("btnExportDb").addEventListener("click", () => {
    const bytes = db.export();
    downloadBlob(new Blob([bytes], { type: "application/x-sqlite3" }), `ironlog_backup_${todayISO()}.sqlite`);
  });

  document.getElementById("importDbInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    db = new SQL.Database(new Uint8Array(buf));
    await persistDb();
    renderAllViews();
    alert("SQLite database restored successfully!");
  });

  function switchTab(targetId) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(targetId).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.target === targetId));
    if (targetId === "view-calendar") renderCalendarView();
    if (targetId === "view-reports") renderReportsView();
    if (targetId === "view-weight") renderWeightView();
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.target));
  });

  renderAllViews();
});