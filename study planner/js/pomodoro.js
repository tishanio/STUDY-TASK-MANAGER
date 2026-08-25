// pomodoro.js — Pomodoro timer

const POM_MODES = {
  pomodoro: { secs: 1500, label: "Focus Time" },
  short:    { secs:  300, label: "Short Break" },
  long:     { secs:  900, label: "Long Break" },
  custom:   { secs: 1500, label: "Timer" }
};

const pom = {
  mode: "custom",
  total: 1500,
  remain: 1500,
  running: false,
  interval: null,
  dots: 0
};

// ── Display ───────────────────────────────────────────────

function pomUpdateDisplay() {
  const m = String(Math.floor(pom.remain / 60)).padStart(2, "0");
  const s = String(pom.remain % 60).padStart(2, "0");
  document.getElementById("pomodoroTime").textContent = `${m}:${s}`;
  document.getElementById("pomLabel").textContent = POM_MODES[pom.mode]?.label || "Timer";
}

function pomUpdateDots() {
  document.querySelectorAll("#pomSessions .pom-dot").forEach((dot, i) => {
    dot.classList.toggle("filled", i < pom.dots);
    dot.classList.toggle("active", i === pom.dots);
  });
}

// ── Mode switching ────────────────────────────────────────

function pomSetMode(mode) {
  pom.mode = mode;
  const isCustom = mode === "custom";

  document.getElementById("customInputs").style.display = isCustom ? "" : "none";

  if (isCustom) {
    const h = parseInt(document.getElementById("timerHours").value,   10) || 0;
    const m = parseInt(document.getElementById("timerMinutes").value, 10) || 0;
    pom.total = (h * 3600 + m * 60) || 1500; // fallback to 25min if both zero
  } else {
    pom.total = POM_MODES[mode].secs;
  }

  pomStop();

  document.querySelectorAll(".pom-mode").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
    btn.classList.toggle("muted",  btn.dataset.mode !== mode);
  });
}

document.querySelectorAll(".pom-mode")
  .forEach(btn => btn.addEventListener("click", () => pomSetMode(btn.dataset.mode)));

["timerHours", "timerMinutes"].forEach(id => {
  document.getElementById(id)?.addEventListener("change", () => {
    if (pom.mode !== "custom") return;
    const h = parseInt(document.getElementById("timerHours").value,   10) || 0;
    const m = parseInt(document.getElementById("timerMinutes").value, 10) || 0;
    pom.total  = (h * 3600 + m * 60) || 1500;
    pom.remain = pom.total;
    pomUpdateDisplay();
  });
});

// ── Controls ──────────────────────────────────────────────

function pomStart() {
  if (pom.running) return;
  pom.running  = true;
  pom.interval = setInterval(() => {
    pom.remain--;
    pomUpdateDisplay();
    if (pom.remain <= 0) pomComplete();
  }, 1000);
}

function pomPause() {
  pom.running = false;
  clearInterval(pom.interval);
  pom.interval = null;
}

function pomStop() {
  pomPause();
  pom.remain = pom.total;
  pomUpdateDisplay();
}

document.getElementById("pomodoroStart").addEventListener("click", pomStart);
document.getElementById("pomodoroPause").addEventListener("click", pomPause);
document.getElementById("pomodoroReset").addEventListener("click", pomStop);

// ── Session complete ──────────────────────────────────────

function pomComplete() {
  pomPause();
  pom.remain = 0;
  pomUpdateDisplay();

  if (document.getElementById("pomodoroSound")?.checked) pomPlayBeep();

  if (pom.mode === "pomodoro" || pom.mode === "custom") {
    pom.dots = Math.min(pom.dots + 1, 4);
    pomUpdateDots();
    pomRecordSession();

    // Credit time to linked task
    const linkedId = document.getElementById("pomTaskLink")?.value;
    if (linkedId) {
      const t = tasks.find(t => t.id === linkedId);
      if (t) {
        t.timeSpent = (t.timeSpent || 0) + pom.total;
        saveTasks();
        renderAll();
      }
    }

    if (pom.dots >= 4) {
      pom.dots = 0;
      pomUpdateDots();
      setTimeout(() => alert("🎉 4 timer sessions done! Take a long break."), 200);
    }

    renderPomStats();
  }
}

// ── Beep ──────────────────────────────────────────────────

function pomPlayBeep() {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1);
    osc.start();
    osc.stop(ctx.currentTime + 1);
  } catch (_) {}
}

// ── Session stats ─────────────────────────────────────────

function pomGetStats() {
  try {
    return JSON.parse(localStorage.getItem(POM_KEY) || "{}");
  } catch {
    return {};
  }
}

function pomRecordSession() {
  const stats = pomGetStats();
  const today = new Date().toISOString().slice(0, 10);
  stats[today] = (stats[today] || 0) + 1;
  localStorage.setItem(POM_KEY, JSON.stringify(stats));
}

function renderPomStats() {
  const el = document.getElementById("pomStatsBody");
  if (!el) return;

  const stats  = pomGetStats();
  const today  = new Date().toISOString().slice(0, 10);
  const todayN = stats[today] || 0;
  const weekN  = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return stats[d.toISOString().slice(0, 10)] || 0;
  }).reduce((a, b) => a + b, 0);

  el.innerHTML = `
    <div class="stat-box"><div class="stat-num">${todayN}</div><div class="stat-label">Today</div></div>
    <div class="stat-box"><div class="stat-num">${weekN}</div><div class="stat-label">This Week</div></div>`;
}

function updatePomTaskLink() {
  const sel = document.getElementById("pomTaskLink");
  if (!sel) return;

  const cur = sel.value;
  sel.innerHTML = `<option value="">— none —</option>` +
    tasks
      .filter(t => !t.completed)
      .map(t => `<option value="${t.id}"${cur === t.id ? " selected" : ""}>${escHtml(t.title)}</option>`)
      .join("");
}

// ── Init ──────────────────────────────────────────────────

pomUpdateDisplay();
pomUpdateDots();
renderPomStats();
