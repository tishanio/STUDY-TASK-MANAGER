// app.js — init, tabs, theme, export/import, notifications

// ── Theme ─────────────────────────────────────────────────

function loadTheme() {
  const dark = localStorage.getItem(THEME_KEY) === "dark";
  document.body.classList.toggle("dark-mode", dark);
  document.getElementById("themeToggle").textContent = dark ? "☀" : "◐";
}

document.getElementById("themeToggle").addEventListener("click", () => {
  const dark = document.body.classList.toggle("dark-mode");
  localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  document.getElementById("themeToggle").textContent = dark ? "☀" : "◐";
});

// ── Tabs ──────────────────────────────────────────────────

const TAB_HANDLERS = {
  calendar: () => renderCalendar(),
  stats:    () => renderStats(),
  pomodoro: () => updatePomTaskLink()
};

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    // Deactivate all
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => {
      c.classList.remove("active");
      c.classList.add("hidden");
    });

    // Activate clicked
    btn.classList.add("active");
    const panel = document.getElementById("tab-" + btn.dataset.tab);
    if (panel) {
      panel.classList.remove("hidden");
      panel.classList.add("active");
    }

    TAB_HANDLERS[btn.dataset.tab]?.();
  });
});

// ── Export ────────────────────────────────────────────────

document.getElementById("exportBtn").addEventListener("click", () => {
  const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const a  = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(
      new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" })
    ),
    download: `study-planner-${ts}.json`
  });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
});

// ── Import ────────────────────────────────────────────────

document.getElementById("importFile").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = evt => {
    try {
      const imported = JSON.parse(evt.target.result);
      if (!Array.isArray(imported)) throw new Error();

      const existing = new Set(tasks.map(t => t.id));
      let added = 0;

      imported.forEach(t => {
        if (!existing.has(t.id)) {
          tasks.push({ ...DEFAULTS, ...t });
          added++;
        }
      });

      saveTasks();
      renderAll();
      alert(`${added} task(s) imported.`);
    } catch {
      alert("Invalid JSON file.");
    }
    e.target.value = "";
  };

  reader.readAsText(file);
});

// ── Notifications ─────────────────────────────────────────

function checkReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = Date.now();

  tasks.forEach(t => {
    if (t.completed || !t.deadline || !t.reminderMins) return;
    const diff = new Date(t.deadline).getTime() - now;
    const win  = Number(t.reminderMins) * 60000;
    if (diff > 0 && Math.abs(diff - win) <= 60000) {
      new Notification("⏰ Study Reminder", { body: `"${t.title}" due in ${t.reminderMins} min!` });
    }
  });
}

// ── renderAll ─────────────────────────────────────────────

function renderAll() {
  document.getElementById("taskCount").textContent = tasks.length;
  updateProgress();
  renderSubjectProgress();
  renderTimelineOrList();
  updateSubjectSuggestions();
  updatePomTaskLink();
  renderPomStats();
  pomUpdateDots();

  const active = document.querySelector(".tab-btn.active")?.dataset.tab;
  if (active === "stats")    renderStats();
  if (active === "calendar") renderCalendar();
}

// ── Init ──────────────────────────────────────────────────

loadTheme();
renderAll();

if ("Notification" in window && Notification.permission === "default") {
  Notification.requestPermission();
}

checkReminders();
setInterval(checkReminders, 60000);
