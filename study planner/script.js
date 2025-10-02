const STORAGE_KEY = "smartStudyTasks_v1";
let tasks = loadTasks();

const taskForm = document.getElementById("taskForm");
const titleInput = document.getElementById("title");
const subjectInput = document.getElementById("subject");
const deadlineInput = document.getElementById("deadline");
const reminderInput = document.getElementById("reminder");
const notesInput = document.getElementById("notes");
const editingIdInput = document.getElementById("editingId");
const saveBtn = document.getElementById("saveBtn");
const clearBtn = document.getElementById("clearBtn");

const timelineContainer = document.getElementById("timelineContainer");
const taskListEl = document.getElementById("taskList");
const viewSelect = document.getElementById("viewSelect");
const filterSubj = document.getElementById("filterSubj");

const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");

renderAll();
requestNotificationPermission();
setInterval(checkReminders, 60 * 1000);
checkReminders();

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const editingId = editingIdInput.value;
  const title = titleInput.value.trim();
  if (!title) return alert("Please enter a title for the task.");

  const taskData = {
    title,
    subject: subjectInput.value.trim(),
    deadline: deadlineInput.value ? new Date(deadlineInput.value).toISOString() : null,
    reminderMins: reminderInput.value ? Number(reminderInput.value) : 0,
    notes: notesInput.value.trim(),
    completed: false,
    createdAt: new Date().toISOString()
  };

  if (editingId) {
    const idx = tasks.findIndex(t => t.id === editingId);
    if (idx !== -1) {
      tasks[idx] = { ...tasks[idx], ...taskData, id: editingId };
    }
  } else {
    taskData.id = generateId();
    tasks.push(taskData);
  }

  saveTasks();
  resetForm();
  renderAll();
});

clearBtn.addEventListener("click", () => {
  resetForm();
});

viewSelect.addEventListener("change", renderAll);
filterSubj.addEventListener("input", renderAll);

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw).map(t => ({ ...t }));
  } catch (err) {
    console.error("Failed to load tasks:", err);
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function generateId() {
  return "t_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 10000).toString(36);
}

function resetForm() {
  taskForm.reset();
  editingIdInput.value = "";
  saveBtn.textContent = "Add Task";
}

function renderAll() {
  renderTimelineOrList();
  renderTaskList();
  updateProgress();
}

function renderTimelineOrList() {
  const view = viewSelect.value;
  const filter = filterSubj.value.trim().toLowerCase();
  const visible = tasks
    .filter(t => (filter ? (t.subject || "").toLowerCase().includes(filter) : true))
    .sort((a, b) => dateVal(a.deadline) - dateVal(b.deadline));

  if (view === "timeline") {
    timelineContainer.style.display = "";
    taskListEl.style.display = "none";
    timelineContainer.innerHTML = "";

    const groups = {};
    visible.forEach(t => {
      const key = t.deadline ? (new Date(t.deadline)).toISOString().slice(0,10) : "no-deadline";
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });

    const keys = Object.keys(groups).sort((a,b) => {
      if (a === "no-deadline") return 1;
      if (b === "no-deadline") return -1;
      return a.localeCompare(b);
    });

    keys.forEach(key => {
      const dayDiv = document.createElement("div");
      dayDiv.className = "day";

      const heading = document.createElement("h4");
      heading.textContent = key === "no-deadline" ? "No deadline" : readableDate(key);
      dayDiv.appendChild(heading);

      groups[key].forEach(t => {
        const tc = document.createElement("div");
        tc.className = "task-card";
        const meta = document.createElement("div");
        meta.className = "task-meta";

        const title = document.createElement("div");
        title.className = "task-title";
        title.textContent = t.title + (t.completed ? " ✅" : "");
        meta.appendChild(title);

        const sub = document.createElement("div");
        sub.className = "task-sub";
        sub.textContent = [t.subject || "No subject", t.deadline ? "Due: " + readableDateTime(t.deadline) : null].filter(Boolean).join(" • ");
        meta.appendChild(sub);

        tc.appendChild(meta);

        const actions = document.createElement("div");
        actions.className = "task-actions";

        const toggle = document.createElement("button");
        toggle.title = "Toggle complete";
        toggle.textContent = t.completed ? "Undo" : "Done";
        toggle.addEventListener("click", () => {
          toggleComplete(t.id);
        });
        actions.appendChild(toggle);

        const edit = document.createElement("button");
        edit.title = "Edit";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => populateFormForEdit(t.id));
        actions.appendChild(edit);

        const del = document.createElement("button");
        del.title = "Delete";
        del.textContent = "Delete";
        del.addEventListener("click", () => {
          if (confirm("Delete this task?")) deleteTask(t.id);
        });
        actions.appendChild(del);

        const urgency = getUrgency(t);
        if (urgency === "overdue") tc.style.borderLeft = "6px solid #f87171";
        else if (urgency === "soon") tc.style.borderLeft = "6px solid #fb923c";
        else tc.style.borderLeft = "6px solid #34d399";

        if (t.notes) {
          const noteBtn = document.createElement("button");
          noteBtn.title = "Notes";
          noteBtn.textContent = "Notes";
          noteBtn.addEventListener("click", () => alert("Notes:\n\n" + t.notes));
          actions.appendChild(noteBtn);
        }

        tc.appendChild(actions);
        dayDiv.appendChild(tc);
      });

      timelineContainer.appendChild(dayDiv);
    });

    if (keys.length === 0) timelineContainer.innerHTML = "<p class='small'>No tasks yet — add one on the left.</p>";
  } else {
    timelineContainer.style.display = "none";
    taskListEl.style.display = "";
  }
}

function renderTaskList() {
  const filter = filterSubj.value.trim().toLowerCase();
  taskListEl.innerHTML = "";
  const visible = tasks
    .filter(t => (filter ? (t.subject || "").toLowerCase().includes(filter) : true))
    .sort((a,b) => dateVal(a.deadline) - dateVal(b.deadline));

  if (visible.length === 0) {
    taskListEl.innerHTML = "<li class='small'>No tasks to show.</li>";
    return;
  }

  visible.forEach(t => {
    const li = document.createElement("li");

    if (t.completed) li.classList.add("completed");

    const left = document.createElement("div");
    left.style.display = "flex";
    left.style.flexDirection = "column";

    const titleRow = document.createElement("div");
    titleRow.style.display = "flex";
    titleRow.style.alignItems = "baseline";
    titleRow.style.gap = "8px";

    const title = document.createElement("strong");
    title.textContent = t.title;
    titleRow.appendChild(title);

    const subj = document.createElement("span");
    subj.className = "small";
    subj.textContent = t.subject ? " • " + t.subject : "";
    titleRow.appendChild(subj);

    left.appendChild(titleRow);

    const meta = document.createElement("div");
    meta.className = "small";
    meta.textContent = t.deadline ? "Due: " + readableDateTime(t.deadline) : "No deadline";
    left.appendChild(meta);

    li.appendChild(left);

    const right = document.createElement("div");
    right.className = "task-actions";

    const toggle = document.createElement("button");
    toggle.textContent = t.completed ? "Undo" : "Done";
    toggle.addEventListener("click", () => toggleComplete(t.id));
    right.appendChild(toggle);

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.addEventListener("click", () => populateFormForEdit(t.id));
    right.appendChild(edit);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.addEventListener("click", () => {
      if (confirm("Delete this task?")) deleteTask(t.id);
    });
    right.appendChild(del);

    if (t.notes) {
      const note = document.createElement("button");
      note.textContent = "Notes";
      note.addEventListener("click", () => alert("Notes:\n\n" + t.notes));
      right.appendChild(note);
    }

    const urgency = getUrgency(t);
    if (urgency === "overdue") li.classList.add("overdue");
    else if (urgency === "soon") li.classList.add("soon");
    else li.classList.add("late");

    li.appendChild(right);
    taskListEl.appendChild(li);
  });
}

function updateProgress() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  progressFill.style.width = pct + "%";
  progressText.textContent = `${pct}% Completed (${done}/${total})`;
}

function populateFormForEdit(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  titleInput.value = t.title || "";
  subjectInput.value = t.subject || "";
  deadlineInput.value = t.deadline ? toInputDateTime(t.deadline) : "";
  reminderInput.value = t.reminderMins ? String(t.reminderMins) : "";
  notesInput.value = t.notes || "";
  editingIdInput.value = t.id;
  saveBtn.textContent = "Save Changes";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderAll();
}

function toggleComplete(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.completed = !t.completed;
  saveTasks();
  renderAll();
}

function readableDate(dateISO) {
  const d = new Date(dateISO);
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
function readableDateTime(dateISO) {
  const d = new Date(dateISO);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
function toInputDateTime(dateISO) {
  const d = new Date(dateISO);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth()+1).padStart(2,"0");
  const dd = String(d.getDate()).padStart(2,"0");
  const hh = String(d.getHours()).padStart(2,"0");
  const min = String(d.getMinutes()).padStart(2,"0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}
function dateVal(val) {
  if (!val) return Infinity;
  return new Date(val).getTime();
}

function getUrgency(t) {
  if (!t.deadline) return "later";
  if (t.completed) return "later";
  const now = Date.now();
  const dd = new Date(t.deadline).getTime();
  if (dd < now) return "overdue";
  const diffMs = dd - now;
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  if (diffDays <= 3) return "soon";
  return "later";
}

function requestNotificationPermission() {
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") {
    Notification.requestPermission().then(permission => {
      console.log("Notification permission:", permission);
    });
  }
}

function checkReminders() {
  const now = Date.now();
  tasks.forEach(t => {
    if (!t.deadline || t.completed) return;
    const deadlineMs = new Date(t.deadline).getTime();
    const reminderOffset = (t.reminderMins || 0) * 60 * 1000;
    const notifyTime = deadlineMs - reminderOffset;
    const delta = notifyTime - now;
    if (delta <= 0 && delta > -60 * 1000) {
      showReminder(t);
    }
  });
}

function showReminder(t) {
  if (t._lastNotified && Date.now() - t._lastNotified < 60 * 1000) return;
  t._lastNotified = Date.now();

  if ("Notification" in window && Notification.permission === "granted") {
    const n = new Notification("Study Reminder: " + t.title, {
      body: (t.subject ? t.subject + " — " : "") + (t.deadline ? "Due " + readableDateTime(t.deadline) : ""),
      tag: t.id
    });
    n.onclick = () => window.focus();
  }

  try {
    if (document.visibilityState === "visible") {
      console.info("Reminder:", t.title);
      const mark = confirm(`Reminder:\n${t.title}\n${t.subject ? t.subject + "\n" : ""}${t.deadline ? "Due: " + readableDateTime(t.deadline) + "\n" : ""}\nMark as completed?`);
      if (mark) {
        t.completed = true;
        saveTasks();
        renderAll();
      }
    }
  } catch (e) {
    console.error("Reminder error:", e);
  }
}
