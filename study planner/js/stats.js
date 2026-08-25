// stats.js — statistics dashboard and charts with award-level motion

const charts = {};

function destroyChart(id) {
  if (charts[id]) {
    charts[id].destroy();
    delete charts[id];
  }
}

function chartOpts(extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, ...extra } }
  };
}

// ── Streak ────────────────────────────────────────────────

function calcStudyStreak() {
  const dates = new Set();

  tasks.forEach(t => {
    (t.completedDates || []).forEach(d => dates.add(d));
    if (t.completed && t.deadline && !t.completedDates?.length) {
      dates.add(t.deadline.slice(0, 10));
    }
  });

  if (!dates.size) return 0;

  let streak = 0;
  let check  = new Date();
  check.setHours(0, 0, 0, 0);

  for (const ds of [...dates].sort().reverse()) {
    const diff = Math.round((check - new Date(ds + "T00:00:00")) / 864e5);
    if (diff <= 1) {
      streak++;
      check = new Date(ds + "T00:00:00");
    } else {
      break;
    }
  }

  return streak;
}

// ── Overview boxes ────────────────────────────────────────

function renderStats() {
  const total  = tasks.length;
  const done   = tasks.filter(t => t.completed).length;
  const active = tasks.filter(t => !t.completed && t.isTracking).length;
  const totalSec = tasks.reduce((acc, t) => {
    let s = t.timeSpent || 0;
    if (t.isTracking && t.trackingStart) {
      s += Math.floor((Date.now() - new Date(t.trackingStart)) / 1000);
    }
    return acc + s;
  }, 0);

  const boxEl = document.getElementById("statBoxes");
  if (boxEl) {
    boxEl.innerHTML = [
      [total,                   "Total"],
      [done,                    "Completed"],
      [active,                  "Tracking"],
      [formatTimeSpent(totalSec), "Study Time"]
    ].map(([n, l]) => `
      <div class="stat-box">
        <div class="stat-num">${n}</div>
        <div class="stat-label">${l}</div>
      </div>`
    ).join("");

    // Stagger stat box reveals
    if (window.gsap) {
      gsap.to(".stat-box", {
        opacity: 1,
        y: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "out"
      });
    }
  }

  const streak   = calcStudyStreak();
  const streakEl = document.getElementById("streakDisplay");
  if (streakEl) {
    streakEl.innerHTML = `
      <span class="streak-num">${streak}</span>
      <span class="streak-fire">${streak > 0 ? "🔥" : "❄️"}</span>
      <span class="streak-label">day${streak !== 1 ? "s" : ""} streak</span>`;

    // Animate streak fill on update
    if (window.gsap) {
      gsap.from(".streak-num::after", {
        width: "0%",
        duration: 1.2,
        ease: "circ.out",
        delay: 0.4
      });
    }
  }

  renderCharts();
  renderSubjectFilterStats();
}

// ── Charts with animation ─────────────────────────────────

function renderCharts() {
  const subjects = getSubjects();

  // Completion %
  destroyChart("completionChart");
  const c1 = document.getElementById("completionChart");
  if (c1 && subjects.length) {
    charts.completionChart = new Chart(c1, {
      type: "bar",
      data: {
        labels: subjects,
        datasets: [{
          label: "Completion %",
          data: subjects.map(s => {
            const st = tasks.filter(t => t.subject === s);
            return st.length ? Math.round(st.filter(t => t.completed).length / st.length * 100) : 0;
          }),
          backgroundColor: "rgba(220,38,38,0.8)",
          borderColor: "rgba(220,38,38,1)",
          borderWidth: 1,
          borderRadius: 2,
          hoverBackgroundColor: "rgba(220,38,38,1)"
        }]
      },
      options: chartOpts({ max: 100 })
    });
    animateChartOnScroll(c1, "completionChart");
  }

  // Hours by subject
  destroyChart("hoursChart");
  const c2 = document.getElementById("hoursChart");
  if (c2 && subjects.length) {
    charts.hoursChart = new Chart(c2, {
      type: "bar",
      data: {
        labels: subjects,
        datasets: [{
          label: "Hours",
          data: subjects.map(s =>
            +(tasks.filter(t => t.subject === s)
              .reduce((a, t) => a + (t.timeSpent || 0), 0) / 3600).toFixed(2)
          ),
          backgroundColor: "rgba(6,182,212,0.8)",
          borderColor: "rgba(6,182,212,1)",
          borderWidth: 1,
          borderRadius: 2,
          hoverBackgroundColor: "rgba(6,182,212,1)"
        }]
      },
      options: chartOpts()
    });
    animateChartOnScroll(c2, "hoursChart");
  }

  // Weekly hours (last 8 weeks)
  destroyChart("weeklyChart");
  const c3 = document.getElementById("weeklyChart");
  if (c3) {
    const now = new Date();
    const buckets = Array.from({ length: 8 }, (_, i) => {
      const end   = new Date(now);
      end.setDate(end.getDate() - (7 - i) * 7);
      end.setHours(23, 59, 59, 999);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      return { start, end, label: `Wk ${i + 1}` };
    });

    charts.weeklyChart = new Chart(c3, {
      type: "line",
      data: {
        labels: buckets.map(b => b.label),
        datasets: [{
          label: "Study Hours",
          data: buckets.map(b =>
            +(tasks
              .filter(t => { const c = new Date(t.createdAt); return c >= b.start && c <= b.end; })
              .reduce((a, t) => a + (t.timeSpent || 0), 0) / 3600).toFixed(2)
          ),
          fill: true,
          tension: 0.4,
          borderColor: "rgba(220,38,38,0.9)",
          backgroundColor: "rgba(220,38,38,0.1)",
          pointBackgroundColor: "rgba(220,38,38,1)",
          pointBorderColor: "#fff",
          pointRadius: 4,
          pointHoverRadius: 6,
          borderWidth: 2
        }]
      },
      options: chartOpts()
    });
    animateChartOnScroll(c3, "weeklyChart");
  }
}

// Animate chart when scrolled into view
function animateChartOnScroll(canvasEl, chartId) {
  if (!window.gsap) return;
  
  gsap.set(canvasEl, { opacity: 0 });
  gsap.to(canvasEl, {
    opacity: 1,
    duration: 0.8,
    scrollTrigger: {
      trigger: canvasEl.parentElement,
      start: "top 80%",
      once: true
    }
  });
}

// ── Subject filter ────────────────────────────────────────

function renderSubjectFilterStats() {
  const el = document.getElementById("subjectFilterStats");
  if (!el) return;

  const subjects = getSubjects();
  el.innerHTML = subjects.length
    ? subjects.map(s =>
        `<button class="subject-chip" onclick="showSubjectStatDetail('${escHtml(s)}')">${escHtml(s)}</button>`
      ).join("")
    : "<p class='muted-text'>No subjects yet.</p>";

  // Animate subject chips
  if (window.gsap) {
    gsap.from(".subject-chip", {
      opacity: 0,
      x: -12,
      duration: 0.5,
      stagger: 0.05,
      ease: "out"
    });
  }

  document.getElementById("subjectStatDetail").innerHTML = "";
}

function showSubjectStatDetail(subj) {
  const el = document.getElementById("subjectStatDetail");
  if (!el) return;

  const st   = tasks.filter(t => t.subject === subj);
  const done = st.filter(t => t.completed).length;
  const pct  = st.length ? Math.round(done / st.length * 100) : 0;

  el.innerHTML = `
    <h3>${escHtml(subj)}</h3>
    <p>Completion: ${done}/${st.length} (${pct}%)</p>
    <ul class="task-list">
      ${st.map(buildTaskCard).join("") || "<li class='empty-msg'>No tasks.</li>"}
    </ul>`;

  // Animate task reveal
  if (window.gsap) {
    gsap.from(".task-list li", {
      opacity: 0,
      x: -12,
      duration: 0.4,
      stagger: 0.03,
      ease: "out"
    });
  }
}
