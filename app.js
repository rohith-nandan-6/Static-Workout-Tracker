/* IronLog Offline SQLite Engine + UI Controller */

const DB_STORAGE_KEY = "ironlog_sqlite_v1";
let SQL = null;
let db = null;
let timerInterval = null;
let calCursor = new Date();
let selectedCalDate = todayISO();

// Pre-seeded Body Parts & Exercises (cleaned & expanded)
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

// Inline Vector Muscle Illustrations (100% Offline)
function getMuscleSVG(bodyPart, highlighted = false) {
  const activeColor = highlighted ? "#38bdf8" : "#64748b";
  const torsoBase = "#1e293b";
  const key = bodyPart.toLowerCase();

  let highlightPaths = "";
  if (key.includes("chest")) {
    highlightPaths = `<path d="M22 26 Q32 23 42 26 L40 37 Q32 39 24 37 Z" fill="${activeColor}" />`;
  } else if (key.includes("tricep")) {
    highlightPaths = `
      <path d="M14 27 L19 27 L18 41 L13 40 Z" fill="${activeColor}" />
      <path d="M45 27 L50 27 L51 40 L46 41 Z" fill="${activeColor}" />`;
  } else if (key.includes("bicep")) {
    highlightPaths = `
      <ellipse cx="16" cy="34" rx="4.2" ry="7" fill="${activeColor}" />
      <ellipse cx="48" cy="34" rx="4.2" ry="7" fill="${activeColor}" />`;
  } else if (key.includes("back")) {
    highlightPaths = `<path d="M21 24 L43 24 L38 45 L26 45 Z" fill="${activeColor}" />`;
  } else if (key.includes("shoulder")) {
    highlightPaths = `
      <circle cx="19" cy="24" r="5.5" fill="${activeColor}" />
      <circle cx="45" cy="24" r="5.5" fill="${activeColor}" />`;
  } else if (key.includes("trap")) {
    highlightPaths = `<polygon points="26,16 38,16 44,23 20,23" fill="${activeColor}" />`;
  } else if (key.includes("leg")) {
    highlightPaths = `
      <path d="M23 47 L31 47 L29 68 L22 68 Z" fill="${activeColor}" />
      <path d="M33 47 L41 47 L42 68 L35 68 Z" fill="${activeColor}" />`;
  } else if (key.includes("calv")) {
    highlightPaths = `
      <ellipse cx="25.5" cy="76" rx="3.5" ry="7" fill="${activeColor}" />
      <ellipse cx="38.5" cy="76" rx="3.5" ry="7" fill="${activeColor}" />`;
  } else {
    highlightPaths = `<circle cx="32" cy="38" r="9" fill="${activeColor}" />`;
  }

  return `
    <svg viewBox="0 0 64 90" xmlns="http://www.w3.org/2000/svg" aria-label="${bodyPart}">
      <circle cx="32" cy="10" r="6" fill="${torsoBase}" />
      <path d="M20 22 L44 22 L41 47 L23 47 Z" fill="${torsoBase}" />
      <path d="M13 24 L19 24 L17 48 L11 48 Z" fill="${torsoBase}" />
      <path d="M45 24 L51 24 L53 48 L47 48 Z" fill="${torsoBase}" />
      <path d="M23 48 L31 48 L29 84 L22 84 Z" fill="${torsoBase}" />
      <path d="M33 48 L41 48 L42 84 L35 84 Z" fill="${torsoBase}" />
      ${highlightPaths}
    </svg>`;
}

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

/* ---------------- IndexedDB Persistence for SQLite Binary ---------------- */
function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("IronLogIDB", 1);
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
  if (savedBytes) {
    db = new SQL.Database(new Uint8Array(savedBytes));
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS body_parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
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

  // Seed body parts and exercises if empty
  const countRes = db.exec(`SELECT COUNT(*) FROM exercises`);
  if (countRes[0].values[0][0] === 0) {
    const insertBP = db.prepare(`INSERT OR IGNORE INTO body_parts (name) VALUES (?)`);
    const insertEx = db.prepare(`INSERT OR IGNORE INTO exercises (body_part, name) VALUES (?, ?)`);
    for (const [bp, list] of Object.entries(DEFAULT_PRESETS)) {
      insertBP.run([bp]);
      for (const ex of list) {
        insertEx.run([bp, ex]);
      }
    }
    insertBP.free();
    insertEx.free();
  }

  await persistDb();
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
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

/* ---------------- Timer Engine (Begin / Pause / Stop) ---------------- */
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
  const clock = document.getElementById("timerClock");
  const dot = document.getElementById("timerDot");
  const statusText = document.getElementById("timerStatusText");
  const btnStart = document.getElementById("btnStartTimer");
  const btnPause = document.getElementById("btnPauseTimer");
  const btnStop = document.getElementById("btnStopTimer");

  clock.textContent = formatHMS(getElapsedMs(t));
  dot.className = "status-dot";

  if (t.status === "idle") {
    statusText.textContent = "Ready";
    btnStart.style.display = "inline-flex";
    btnStart.textContent = "▶ Begin Workout";
    btnPause.style.display = "none";
    btnStop.style.display = "none";
  } else if (t.status === "running") {
    dot.classList.add("running");
    statusText.textContent = `Active (${t.date})`;
    btnStart.style.display = "none";
    btnPause.style.display = "inline-flex";
    btnStop.style.display = "inline-flex";
  } else if (t.status === "paused") {
    dot.classList.add("paused");
    statusText.textContent = `Paused (${t.date})`;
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
    db.run(
      `UPDATE active_timer SET date = ?, status = 'running', started_at = ?, accumulated_ms = 0 WHERE id = 1`,
      [activeDate, Date.now()]
    );
  } else if (t.status === "paused") {
    db.run(
      `UPDATE active_timer SET status = 'running', started_at = ? WHERE id = 1`,
      [Date.now()]
    );
  }
  await persistDb();
  renderTimerUI();
}

async function pauseTimer() {
  const t = getTimerState();
  if (t.status !== "running") return;
  const elapsed = getElapsedMs(t);
  db.run(
    `UPDATE active_timer SET status = 'paused', started_at = 0, accumulated_ms = ? WHERE id = 1`,
    [elapsed]
  );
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

/* ---------------- Muscle Variation Strip (>2 Variations Rule) ---------------- */
function renderMuscleStrip(containerId, dateStr) {
  const container = document.getElementById(containerId);
  const rows = queryAll(
    `SELECT body_part, COUNT(DISTINCT exercise_name) AS variations
     FROM workout_entries
     WHERE date = ?
     GROUP BY body_part
     ORDER BY variations DESC, body_part ASC`,
    [dateStr]
  );

  if (!rows.length) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = rows
    .map((r) => {
      const isHighlighted = r.variations > 2;
      return `
        <div class="muscle-badge-card ${isHighlighted ? "featured" : ""}">
          ${getMuscleSVG(r.body_part, isHighlighted)}
          <div>
            <div style="font-weight:700; font-size:0.9rem;">${escapeHtml(r.body_part)}</div>
            <div class="muted">${r.variations} variation${r.variations > 1 ? "s" : ""} ${
              isHighlighted ? "• Peak Focus" : ""
            }</div>
          </div>
        </div>`;
    })
    .join("");
}

/* ---------------- Searchable Exercise Combobox ---------------- */
function renderExerciseDropdown(filterText = "") {
  const dropdown = document.getElementById("exerciseDropdown");
  const q = filterText.trim().toLowerCase();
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
    html += `<div class="combo-group-label">${escapeHtml(bp)}</div>`;
    for (const name of names) {
      html += `
        <div class="combo-item" data-bp="${escapeHtml(bp)}" data-name="${escapeHtml(name)}">
          <span>${escapeHtml(name)}</span>
          <span class="muted">+ Add</span>
        </div>`;
    }
  }

  // Inline Create Option if exact match doesn't exist
  const exactMatch = exercises.some((e) => e.name.toLowerCase() === q);
  if (q && !exactMatch) {
    const bodyParts = queryAll(`SELECT name FROM body_parts ORDER BY name ASC`);
    const bpOptions = bodyParts
      .map((b) => `<option value="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`)
      .join("");
    html += `
      <div class="combo-create-box">
        <div style="font-size:0.84rem; font-weight:700;">Create new exercise: "${escapeHtml(filterText.trim())}"</div>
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
  db.run(
    `INSERT INTO workout_entries (date, body_part, exercise_name, order_index) VALUES (?, ?, ?, ?)`,
    [dateStr, bodyPart, exerciseName, countRow ? countRow.c : 0]
  );

  // Show Last Session reference banner
  const prevEntry = queryOne(
    `SELECT id, date FROM workout_entries WHERE exercise_name = ? AND date < ? ORDER BY date DESC, id DESC LIMIT 1`,
    [exerciseName, dateStr]
  );
  const banner = document.getElementById("lastSessionBanner");
  if (prevEntry) {
    const prevSets = queryAll(`SELECT weight, reps FROM sets WHERE entry_id = ? ORDER BY set_number ASC`, [prevEntry.id]);
    const unit = getSetting("unit", "kg");
    if (prevSets.length) {
      const summary = prevSets.map((s) => `${s.weight}${unit}×${s.reps}`).join(", ");
      banner.textContent = `Last (${prevEntry.date}): ${summary}`;
    } else {
      banner.textContent = "";
    }
  } else {
    banner.textContent = `First time logging ${exerciseName} — set your baseline!`;
  }

  await persistDb();
  renderLogView();
}

/* ---------------- Render Workout Log (Collapsed by Default) ---------------- */
function renderLogView() {
  const dateStr = document.getElementById("activeDateInput").value || todayISO();
  const unit = getSetting("unit", "kg");
  document.getElementById("logDateLabel").textContent = dateStr === todayISO() ? `Today (${dateStr})` : dateStr;

  renderMuscleStrip("logMuscleStrip", dateStr);

  const entries = queryAll(
    `SELECT * FROM workout_entries WHERE date = ? ORDER BY order_index ASC, id ASC`,
    [dateStr]
  );
  document.getElementById("exerciseCount").textContent = entries.length;

  let totalSets = 0;
  let totalVolume = 0;

  const listEl = document.getElementById("loggedExercisesList");
  if (!entries.length) {
    listEl.innerHTML = `<div class="muted" style="padding:12px 0;">No exercises logged for this date yet. Search above to add one.</div>`;
    document.getElementById("daySummaryStats").textContent = `0 sets • 0 ${unit} vol`;
    return;
  }

  listEl.innerHTML = entries
    .map((entry) => {
      const sets = queryAll(`SELECT * FROM sets WHERE entry_id = ? ORDER BY set_number ASC, id ASC`, [entry.id]);
      totalSets += sets.length;
      const vol = sets.reduce((acc, s) => acc + s.weight * s.reps, 0);
      totalVolume += vol;

      const topSet = sets.reduce(
        (best, s) => (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best),
        null
      );
      const summaryText = sets.length
        ? `${sets.length} set${sets.length > 1 ? "s" : ""} • Top: ${topSet.weight} ${unit} × ${topSet.reps} • Vol: ${Math.round(vol)} ${unit}`
        : `0 sets logged — tap to add sets`;

      const defaultWeight = topSet ? topSet.weight : "";
      const defaultReps = topSet ? topSet.reps : "";

      const setsHtml = sets
        .map(
          (s, idx) => `
          <div class="set-row">
            <div class="set-num">#${idx + 1}</div>
            <input type="number" step="0.5" value="${s.weight}" data-set-id="${s.id}" data-field="weight" aria-label="Weight" />
            <input type="number" step="1" value="${s.reps}" data-set-id="${s.id}" data-field="reps" aria-label="Reps" />
            <button class="danger sm btn-del-set" data-set-id="${s.id}" title="Delete Set">✕</button>
          </div>`
        )
        .join("");

      return `
        <div class="exercise-item" data-entry-id="${entry.id}">
          <div class="exercise-summary">
            <div class="exercise-summary-left">
              <div class="exercise-name">${escapeHtml(entry.exercise_name)} <span class="badge-sqlite">${escapeHtml(entry.body_part)}</span></div>
              <div class="exercise-meta">${summaryText}</div>
            </div>
            <span class="chevron">▼</span>
          </div>
          <div class="exercise-body">
            ${setsHtml}
            <div class="add-set-bar">
              <input type="number" step="0.5" class="new-set-weight" placeholder="Weight (${unit})" value="${defaultWeight}" />
              <input type="number" step="1" class="new-set-reps" placeholder="Reps" value="${defaultReps}" />
              <button class="primary sm btn-add-set" data-entry-id="${entry.id}">+ Set</button>
            </div>
            <div style="margin-top:10px; display:flex; justify-content:flex-end;">
              <button class="danger sm btn-del-entry" data-entry-id="${entry.id}">Remove Exercise</button>
            </div>
          </div>
        </div>`;
    })
    .join("");

  document.getElementById("daySummaryStats").textContent = `${totalSets} sets • ${Math.round(totalVolume).toLocaleString()} ${unit} vol`;

  // Accordion Toggle (collapsed by default)
  listEl.querySelectorAll(".exercise-summary").forEach((header) => {
    header.addEventListener("click", () => {
      header.parentElement.classList.toggle("expanded");
    });
  });

  // Add Set
  listEl.querySelectorAll(".btn-add-set").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const entryId = Number(btn.dataset.entryId);
      const wrap = btn.parentElement;
      const w = parseFloat(wrap.querySelector(".new-set-weight").value);
      const r = parseInt(wrap.querySelector(".new-set-reps").value, 10);
      if (isNaN(w) || isNaN(r) || r <= 0) return;

      const countRow = queryOne(`SELECT COUNT(*) AS c FROM sets WHERE entry_id = ?`, [entryId]);
      db.run(`INSERT INTO sets (entry_id, set_number, weight, reps) VALUES (?, ?, ?, ?)`, [
        entryId,
        (countRow ? countRow.c : 0) + 1,
        w,
        r
      ]);
      await persistDb();
      renderLogView();
      // Keep the current exercise expanded after adding a set
      const reopened = listEl.querySelector(`.exercise-item[data-entry-id="${entryId}"]`);
      if (reopened) reopened.classList.add("expanded");
    });
  });

  // Inline Edit Set
  listEl.querySelectorAll(".set-row input").forEach((inp) => {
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
  listEl.querySelectorAll(".btn-del-set").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const setId = Number(btn.dataset.setId);
      const entryEl = btn.closest(".exercise-item");
      const entryId = entryEl.dataset.entryId;
      db.run(`DELETE FROM sets WHERE id = ?`, [setId]);
      await persistDb();
      renderLogView();
      const reopened = listEl.querySelector(`.exercise-item[data-entry-id="${entryId}"]`);
      if (reopened) reopened.classList.add("expanded");
    });
  });

  // Delete Exercise Entry
  listEl.querySelectorAll(".btn-del-entry").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const entryId = Number(btn.dataset.entryId);
      db.run(`DELETE FROM sets WHERE entry_id = ?`, [entryId]);
      db.run(`DELETE FROM workout_entries WHERE id = ?`, [entryId]);
      await persistDb();
      renderLogView();
    });
  });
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

  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-day empty"></div>`;
  }

  const today = todayISO();
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${prefix}-${String(d).padStart(2, "0")}`;
    const hasWorkout = workoutDays.has(iso);
    const classes = [
      "cal-day",
      iso === today ? "today" : "",
      iso === selectedCalDate ? "selected" : ""
    ].join(" ");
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
  document.getElementById("calSelectedTitle").textContent = `History: ${dateStr}`;
  renderMuscleStrip("calMuscleStrip", dateStr);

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
      const sets = queryAll(`SELECT weight, reps FROM sets WHERE entry_id = ? ORDER BY set_number ASC`, [e.id]);
      const summary = sets.length
        ? sets.map((s) => `${s.weight}${unit} × ${s.reps}`).join(" | ")
        : "No sets recorded";
      return `
        <div class="exercise-item">
          <div class="exercise-summary">
            <div class="exercise-summary-left">
              <div class="exercise-name">${escapeHtml(e.exercise_name)} <span class="badge-sqlite">${escapeHtml(e.body_part)}</span></div>
              <div class="exercise-meta">${sets.length} sets (tap to view breakdown)</div>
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

/* ---------------- Reports & Export (Weekly / Monthly / Yearly) ---------------- */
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

  const sessionRow = queryOne(
    `SELECT COUNT(DISTINCT date) AS sessions FROM workout_entries WHERE date >= ?`,
    [startDate]
  );
  const durRow = queryOne(
    `SELECT COALESCE(SUM(duration_seconds), 0) AS total_sec FROM workouts WHERE date >= ?`,
    [startDate]
  );
  const volRow = queryOne(
    `SELECT COUNT(s.id) AS total_sets, COALESCE(SUM(s.weight * s.reps), 0) AS total_vol
     FROM sets s
     JOIN workout_entries we ON s.entry_id = we.id
     WHERE we.date >= ?`,
    [startDate]
  );

  const sessions = sessionRow ? sessionRow.sessions : 0;
  const totalHrs = ((durRow ? durRow.total_sec : 0) / 3600).toFixed(1);
  const totalSets = volRow ? volRow.total_sets : 0;
  const totalVol = Math.round(volRow ? volRow.total_vol : 0);

  document.getElementById("reportKpis").innerHTML = `
    <div class="kpi-box"><div class="kpi-val">${sessions}</div><div class="kpi-lbl">Workouts Completed</div></div>
    <div class="kpi-box"><div class="kpi-val">${totalHrs} hrs</div><div class="kpi-lbl">Active Gym Time</div></div>
    <div class="kpi-box"><div class="kpi-val">${totalSets}</div><div class="kpi-lbl">Total Working Sets</div></div>
    <div class="kpi-box"><div class="kpi-val">${totalVol.toLocaleString()} ${unit}</div><div class="kpi-lbl">Total Volume Lifted</div></div>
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

  // Show muscle visuals for body parts with >2 variations in period
  const visualsEl = document.getElementById("reportMuscleVisuals");
  visualsEl.innerHTML = bpStats
    .filter((b) => b.variations > 2)
    .map(
      (b) => `
      <div class="muscle-badge-card featured">
        ${getMuscleSVG(b.body_part, true)}
        <div>
          <div style="font-weight:700; font-size:0.9rem;">${escapeHtml(b.body_part)}</div>
          <div class="muted">${b.variations} variations trained</div>
        </div>
      </div>`
    )
    .join("");

  document.getElementById("reportBodyPartTable").innerHTML = bpStats.length
    ? bpStats
        .map(
          (b) => `
        <tr>
          <td><strong>${escapeHtml(b.body_part)}</strong></td>
          <td>${b.sessions}</td>
          <td>${b.variations}</td>
          <td>${b.sets_count}</td>
          <td>${Math.round(b.volume).toLocaleString()} ${unit}</td>
        </tr>`
        )
        .join("")
    : `<tr><td colspan="5" class="muted">No workouts in this period yet.</td></tr>`;

  const prRows = queryAll(
    `SELECT we.exercise_name,
            MAX(s.weight) AS max_weight,
            MAX(s.reps) AS max_reps,
            MAX(s.weight * (1.0 + s.reps / 30.0)) AS est_1rm,
            COUNT(s.id) AS total_sets
     FROM sets s
     JOIN workout_entries we ON s.entry_id = we.id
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

  // Draw lightweight Canvas line chart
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

    ctx.strokeStyle = "#38bdf8";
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
    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px sans-serif";
    ctx.fillText("Log at least 2 body weight entries to plot trend curve.", 20, 90);
  }

  const listEl = document.getElementById("weightHistoryList");
  listEl.innerHTML = [...rows]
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

  // Register Service Worker for Offline iPhone PWA
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  // Apply persisted theme & unit
  const savedTheme = getSetting("theme", "dark");
  document.documentElement.setAttribute("data-theme", savedTheme);
  document.getElementById("themeSelect").value = savedTheme;

  const savedUnit = getSetting("unit", "kg");
  document.getElementById("unitSelect").value = savedUnit;

  // Set default date
  const dateInput = document.getElementById("activeDateInput");
  dateInput.value = todayISO();
  dateInput.addEventListener("change", () => renderLogView());

  // Theme & Unit Listeners
  document.getElementById("themeSelect").addEventListener("change", async (e) => {
    document.documentElement.setAttribute("data-theme", e.target.value);
    await setSetting("theme", e.target.value);
  });
  document.getElementById("unitSelect").addEventListener("change", async (e) => {
    await setSetting("unit", e.target.value);
    renderAllViews();
  });

  // Timer Buttons
  document.getElementById("btnStartTimer").addEventListener("click", startOrResumeTimer);
  document.getElementById("btnPauseTimer").addEventListener("click", pauseTimer);
  document.getElementById("btnStopTimer").addEventListener("click", stopAndSaveTimer);
  renderTimerUI();
  timerInterval = setInterval(renderTimerUI, 1000);

  // Body Part Creator
  document.getElementById("btnNewBodyPartModal").addEventListener("click", () => {
    const box = document.getElementById("newBodyPartBox");
    box.style.display = box.style.display === "none" ? "block" : "none";
  });
  document.getElementById("btnCancelBodyPart").addEventListener("click", () => {
    document.getElementById("newBodyPartBox").style.display = "none";
  });
  document.getElementById("btnSaveBodyPart").addEventListener("click", async () => {
    const val = document.getElementById("newBodyPartInput").value.trim();
    if (!val) return;
    db.run(`INSERT OR IGNORE INTO body_parts (name) VALUES (?)`, [val]);
    await persistDb();
    document.getElementById("newBodyPartInput").value = "";
    document.getElementById("newBodyPartBox").style.display = "none";
    renderExerciseDropdown(document.getElementById("exerciseSearchInput").value);
  });

  // Searchable Combobox Listeners
  const searchInput = document.getElementById("exerciseSearchInput");
  searchInput.addEventListener("focus", () => renderExerciseDropdown(searchInput.value));
  searchInput.addEventListener("input", () => renderExerciseDropdown(searchInput.value));
  document.addEventListener("click", (e) => {
    if (!document.getElementById("exerciseCombobox").contains(e.target)) {
      document.getElementById("exerciseDropdown").classList.remove("open");
    }
  });

  // Calendar Navigation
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

  // Reports Listeners
  document.getElementById("reportPeriodSelect").addEventListener("change", renderReportsView);
  document.getElementById("btnExportCSV").addEventListener("click", exportReportCSV);
  document.getElementById("btnPrintReport").addEventListener("click", () => window.print());

  // Body Weight Logger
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

  // SQLite Export & Import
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

  // Bottom / Top Tab Navigation
  function switchTab(targetId) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(targetId).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.target === targetId);
    });
    if (targetId === "view-calendar") renderCalendarView();
    if (targetId === "view-reports") renderReportsView();
    if (targetId === "view-weight") renderWeightView();
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.target));
  });

  renderAllViews();
});