// store.js — shared state, storage, utilities

const STORAGE_KEY = "smartStudyTasks_v2";
const THEME_KEY   = "smartStudyTheme_v1";
const POM_KEY     = "pomStats_v1";

const DEFAULTS = {
  timeSpent: 0,
  isTracking: false,
  trackingStart: null,
  recurring: "none",
  completedDates: [],
  reminderMins: "",
  notes: ""
};

let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
  .map(t => ({ ...DEFAULTS, ...t }));

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function getSubjects() {
  return [...new Set(tasks.map(t => t.subject).filter(Boolean))];
}

function escHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readableDate(iso) {
  return iso
    ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
    : "No deadline";
}

function readableDateTime(iso) {
  return iso
    ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "No deadline";
}

function toInputDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function dateVal(iso) {
  return iso ? new Date(iso).getTime() : Infinity;
}

function getUrgency(t) {
  if (t.completed) return "done";
  if (!t.deadline) return t.priority || "low";
  const diff = new Date(t.deadline) - Date.now();
  if (diff < 0) return "overdue";
  if (diff < 864e5) return "due-soon";
  return t.priority || "low";
}

function formatTimeSpent(s) {
  if (!s || s <= 0) return "0m";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function priorityOrder(p) {
  return { high: 0, medium: 1, low: 2 }[p] ?? 1;
}

function priorityIcon(p) {
  return { high: "🔴", medium: "🟡", low: "🟢" }[p] ?? "🟡";
}
