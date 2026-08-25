// tasks.js — form, CRUD, time tracking, rendering

const $ = id => document.getElementById(id);

const BORDER = {
  overdue: "border-red",
  "due-soon": "border-orange",
  high: "border-red",
  medium: "border-orange",
  low: "border-green",
  done: "border-green"
};

// ── Task card builder ──────────────────────────────────────

function buildTaskCard(t) {
  const liveTime = t.isTracking
    ? (t.timeSpent || 0) + Math.floor((Date.now() - new Date(t.trackingStart)) / 1000)
    : (t.timeSpent || 0);

  const doneStyle = t.completed ? "style='opacity:.6;text-decoration:line-through'" : "";
  const recurBadge = t.recurring !== "none"
    ? `<span class="badge">${t.recurring === "daily" ? "↻ Daily" : "↻ Weekly"}</span>`
    : "";

  return `
    <li class="task-item ${BORDER[getUrgency(t)] || "border-green"}" data-id="${t.id}"
        draggable="true"
        ondragstart="handleDragStart(event, '${t.id}')"
        ondragend="handleDragEnd(event)">
      <div class="task-header">
        <span>${priorityIcon(t.priority)}</span>
        <strong ${doneStyle}>${escHtml(t.title)}</strong>
        ${recurBadge}
      </div>
      <div class="task-meta">
        ${t.subject ? `<span class="meta-chip">${escHtml(t.subject)}</span>` : ""}
        <span class="meta-chip">${readableDateTime(t.deadline)}</span>
        <span class="meta-chip">${formatTimeSpent(liveTime)}</span>
        ${t.isTracking ? `<span class="meta-chip tracking-badge">● Tracking</span>` : ""}
      </div>
      <div class="task-actions">
        <button class="btn-done"   onclick="toggleDone('${t.id}')">${t.completed ? "↩ Undo" : "✔ Done"}</button>
        <button class="btn-edit"   onclick="editTask('${t.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteTask('${t.id}')">Delete</button>
        ${t.notes ? `<button class="btn-notes" onclick="showNotes('${t.id}')">Notes</button>` : ""}
        <button class="btn-track"  onclick="toggleTimeTracking('${t.id}')">${t.isTracking ? "⏸ Stop" : "⏱ Track"}</button>
      </div>
    </li>`;
}

function showNotes(id) {
  const t = tasks.find(t => t.id === id);
  if (t?.notes) alert(`Notes: "${t.title}"\n\n${t.notes}`);
}

// ── Form ──────────────────────────────────────────────────

$("taskForm").addEventListener("submit", e => {
  e.preventDefault();
  const id  = $("editingId").value;
  const raw = $("deadline").value;

  const data = {
    title:       $("title").value.trim(),
    subject:     $("subject").value.trim(),
    priority:    $("priority").value,
    deadline:    raw ? new Date(raw).toISOString() : null,
    reminderMins: parseInt($("reminder").value, 10) || "",
    recurring:   $("recurring").value,
    notes:       $("notes").value.trim()
  };

  if (id) {
    const i = tasks.findIndex(t => t.id === id);
    if (i !== -1) tasks[i] = { ...tasks[i], ...data };
  } else {
    tasks.push({
      ...DEFAULTS, ...data,
      id: generateId(),
      completed: false,
      createdAt: new Date().toISOString()
    });
  }

  saveTasks();
  clearForm();
  renderAll();
});

function clearForm() {
  $("taskForm").reset();
  $("editingId").value    = "";
  $("saveBtn").textContent = "Add Task";
  $("priority").value     = "medium";
  $("recurring").value    = "none";
}

function editTask(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;

  ["title", "subject", "notes"].forEach(f => $(f).value = t[f] || "");
  $("priority").value  = t.priority  || "medium";
  $("deadline").value  = toInputDateTime(t.deadline);
  $("reminder").value  = t.reminderMins || "";
  $("recurring").value = t.recurring || "none";
  $("editingId").value = t.id;
  $("saveBtn").textContent = "Save Changes";
  $("taskForm").scrollIntoView({ behavior: "smooth" });
}

$("clearBtn").addEventListener("click", clearForm);

// ── CRUD ──────────────────────────────────────────────────

function deleteTask(id) {
  if (!confirm("Delete?")) return;
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderAll();
}

function toggleDone(id) {
  const t     = tasks.find(t => t.id === id);
  if (!t) return;
  const today = new Date().toISOString().slice(0, 10);

  if (!t.completed) {
    // Stop timer if running
    if (t.isTracking) {
      t.timeSpent    = (t.timeSpent || 0) + Math.floor((Date.now() - new Date(t.trackingStart)) / 1000);
      t.isTracking   = false;
      t.trackingStart = null;
    }

    t.completed     = true;
    t.completedDates = t.completedDates || [];
    if (!t.completedDates.includes(today)) t.completedDates.push(today);

    // Spawn next recurring task
    if (t.recurring !== "none" && t.deadline) {
      const next = new Date(t.deadline);
      t.recurring === "daily"
        ? next.setDate(next.getDate() + 1)
        : next.setDate(next.getDate() + 7);

      tasks.push({
        ...t,
        id: generateId(),
        completed: false,
        createdAt: new Date().toISOString(),
        deadline: next.toISOString(),
        timeSpent: 0,
        isTracking: false,
        trackingStart: null,
        completedDates: []
      });
    }
  } else {
    t.completed      = false;
    t.completedDates = (t.completedDates || []).filter(d => d !== today);
  }

  saveTasks();
  renderAll();
}

// ── Time tracking ─────────────────────────────────────────

function toggleTimeTracking(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;

  if (t.isTracking) {
    t.timeSpent    = (t.timeSpent || 0) + Math.floor((Date.now() - new Date(t.trackingStart)) / 1000);
    t.isTracking   = false;
    t.trackingStart = null;
  } else {
    t.isTracking   = true;
    t.trackingStart = new Date().toISOString();
  }

  saveTasks();
  renderAll();
}

// ── Progress ──────────────────────────────────────────────

function updateProgress() {
  const total = tasks.length;
  const done  = tasks.filter(t => t.completed).length;
  const pct   = total ? Math.round(done / total * 100) : 0;

  const fill = $("progressFill");
  const text = $("progressText");
  if (fill) fill.style.width = pct + "%";
  if (text) text.textContent = `${pct}% Completed (${done}/${total})`;
}

function renderSubjectProgress() {
  const el = $("subjectProgressList");
  if (!el) return;

  const subjects = getSubjects();
  if (!subjects.length) {
    el.innerHTML = "<p class='muted-text'>No subjects yet.</p>";
    return;
  }

  el.innerHTML = subjects.map(s => {
    const st   = tasks.filter(t => t.subject === s);
    const done = st.filter(t => t.completed).length;
    const pct  = Math.round(done / st.length * 100);

    return `
      <div class="subj-prog">
        <div class="subj-prog-label">
          <span>${escHtml(s)}</span>
          <span>${done}/${st.length}</span>
        </div>
        <div class="progress-bar" style="margin:4px 0 8px">
          <div style="width:${pct}%;height:100%;background:var(--accent);transition:width .4s"></div>
        </div>
      </div>`;
  }).join("");
}

function updateSubjectSuggestions() {
  const dl = $("subjectSuggestions");
  if (dl) dl.innerHTML = getSubjects().map(s => `<option value="${escHtml(s)}">`).join("");
}

// ── Filter / sort ─────────────────────────────────────────

function getFilteredSorted() {
  const sub  = ($("filterSubj")?.value  || "").toLowerCase();
  const srch = ($("searchTasks")?.value || "").toLowerCase();
  const srt  =  $("sortBy")?.value || "deadline";

  return tasks
    .filter(t =>
      (!sub  || (t.subject || "").toLowerCase().includes(sub)) &&
      (!srch || [t.title, t.subject, t.notes].some(f => (f || "").toLowerCase().includes(srch)))
    )
    .sort((a, b) => {
      if (srt === "priority") return priorityOrder(a.priority) - priorityOrder(b.priority);
      if (srt === "created")  return new Date(a.createdAt) - new Date(b.createdAt);
      return dateVal(a.deadline) - dateVal(b.deadline);
    });
}

// ── Render list / timeline ────────────────────────────────

function renderTimelineOrList() {
  const isList = $("viewSelect")?.value === "list";
  const tEl    = $("timelineContainer");
  const lEl    = $("taskList");
  const items  = getFilteredSorted();

  if (isList) {
    if (tEl) tEl.style.display = "none";
    if (lEl) {
      lEl.style.display = "";
      lEl.innerHTML = items.length
        ? items.map(buildTaskCard).join("")
        : `<li class="empty-msg">No tasks yet.</li>`;
    }
  } else {
    if (lEl) lEl.style.display = "none";
    if (!tEl) return;

    tEl.style.display = "";
    if (!items.length) {
      tEl.innerHTML = `<p class="empty-msg">No tasks yet.</p>`;
      return;
    }

    // Group by date label
    const groups = {};
    items.forEach(t => {
      const key = t.deadline
        ? new Date(t.deadline).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })
        : "No Deadline";
      (groups[key] = groups[key] || []).push(t);
    });

    tEl.innerHTML = Object.entries(groups).map(([label, ts]) => `
      <div class="timeline-group">
        <div class="timeline-date-label">${escHtml(label)}</div>
        <ul class="task-list timeline-list">${ts.map(buildTaskCard).join("")}</ul>
      </div>`
    ).join("");
  }
}

// Bind toolbar controls
["filterSubj", "searchTasks", "sortBy", "viewSelect"]
  .forEach(id => $(id)?.addEventListener("input", () => {
    if (typeof renderAll === "function") renderAll();
  }));

// Live-update tracked task timers
setInterval(() => {
  if (tasks.some(t => t.isTracking) && typeof renderAll === "function") {
    renderTimelineOrList();
  }
}, 1000);
