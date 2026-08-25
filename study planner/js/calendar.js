// calendar.js — month / week calendar

let calDate = new Date();
let draggedTaskId = null;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function dotColor(priority) {
  return { high: "#ef4444", medium: "#f59e0b", low: "#16a34a" }[priority] ?? "#16a34a";
}

function getTasksOnDay(date) {
  return tasks.filter(t => {
    if (!t.deadline) return false;
    const d = new Date(t.deadline);
    return d.getFullYear() === date.getFullYear()
      && d.getMonth()      === date.getMonth()
      && d.getDate()       === date.getDate();
  });
}

// ── Drag and Drop ─────────────────────────────────────────

function handleDragStart(e, taskId) {
  draggedTaskId = taskId;
  e.dataTransfer.effectAllowed = "move";
  e.target.style.opacity = "0.5";
}

function handleDragEnd(e) {
  draggedTaskId = null;
  e.target.style.opacity = "1";
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
}

function handleDrop(e, year, month, day) {
  e.preventDefault();
  if (!draggedTaskId) return;

  const task = tasks.find(t => t.id === draggedTaskId);
  if (task) {
    const newDeadline = new Date(year, month, day, 12, 0, 0);
    task.deadline = newDeadline.toISOString();
    saveTasks();
    renderAll();
  }
  
  draggedTaskId = null;
}

function renderCalendar() {
  document.getElementById("calDayDetail").innerHTML = "";
  document.getElementById("calMode").value === "month"
    ? renderMonth()
    : renderWeek();
}

// ── Month view ────────────────────────────────────────────

function renderMonth() {
  const y     = calDate.getFullYear();
  const m     = calDate.getMonth();
  const today = new Date();
  const firstDay  = new Date(y, m, 1).getDay();
  const totalDays = new Date(y, m + 1, 0).getDate();

  document.getElementById("calTitle").textContent = `${MONTHS[m]} ${y}`;

  const emptyCells = Array(firstDay).fill(`<div class="cal-cell empty"></div>`).join("");

  const dayCells = Array.from({ length: totalDays }, (_, i) => {
    const day    = i + 1;
    const date   = new Date(y, m, day);
    const isToday = date.toDateString() === today.toDateString();
    const dots   = getTasksOnDay(date)
      .map(t => `<span class="cal-dot" style="background:${dotColor(t.priority)}"></span>`)
      .join("");

    return `
      <div class="cal-cell${isToday ? " today" : ""}" 
           onclick="showCalDayDetail(${y},${m},${day})"
           ondragover="handleDragOver(event)"
           ondrop="handleDrop(event, ${y}, ${m}, ${day})">
        <span class="cal-day-num">${day}</span>
        <div class="cal-dots">${dots}</div>
      </div>`;
  }).join("");

  document.getElementById("calGrid").innerHTML = `
    <div class="cal-grid-month">
      ${DAYS.map(d => `<div class="cal-day-name">${d}</div>`).join("")}
      ${emptyCells}
      ${dayCells}
    </div>`;
}

// ── Week view ─────────────────────────────────────────────

function renderWeek() {
  const start = new Date(calDate);
  start.setDate(start.getDate() - start.getDay());

  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const today = new Date();
  const fmt   = d => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  document.getElementById("calTitle").textContent = `${fmt(start)} – ${fmt(end)}`;

  const cols = Array.from({ length: 7 }, (_, i) => {
    const day     = new Date(start);
    day.setDate(day.getDate() + i);
    const isToday = day.toDateString() === today.toDateString();
    const label   = day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const dt      = getTasksOnDay(day);

    const cards = dt.length
      ? dt.map(t => `
          <div class="cal-week-task${t.completed ? " done" : ""}"
               style="border-left-color:${dotColor(t.priority)}">
            ${escHtml(t.title)}
          </div>`).join("")
      : `<div class="cal-week-empty">—</div>`;

    return `
      <div class="cal-week-col${isToday ? " today" : ""}">
        <div class="cal-week-header">${escHtml(label)}</div>
        <div class="cal-week-tasks">${cards}</div>
      </div>`;
  }).join("");

  document.getElementById("calGrid").innerHTML = `<div class="cal-grid-week">${cols}</div>`;
}

// ── Day detail ────────────────────────────────────────────

function showCalDayDetail(y, m, d) {
  const date = new Date(y, m, d);
  const dt   = getTasksOnDay(date);
  const el   = document.getElementById("calDayDetail");
  if (!el) return;

  el.innerHTML = dt.length
    ? `<h3>Tasks — ${readableDate(date.toISOString())}</h3>
       <ul class="task-list">${dt.map(buildTaskCard).join("")}</ul>`
    : `<p class="muted-text">No tasks on ${readableDate(date.toISOString())}.</p>`;
}

// ── Navigation ────────────────────────────────────────────

["calPrev", "calNext"].forEach(id => {
  document.getElementById(id).addEventListener("click", () => {
    const isMonth = document.getElementById("calMode").value === "month";
    const dir     = id === "calPrev" ? -1 : 1;
    isMonth
      ? calDate.setMonth(calDate.getMonth() + dir)
      : calDate.setDate(calDate.getDate() + dir * 7);
    renderCalendar();
  });
});

document.getElementById("calMode").addEventListener("change", renderCalendar);
