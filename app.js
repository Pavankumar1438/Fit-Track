/* =====================================================
   FitTrack Pro — app.js
   Central JS logic for all pages
   Handles:
   - Session/local storage
   - Dashboard meters
   - Activities filtering & adding
   - Meals add/remove
   - Insights charts
   - Modal overlays
   - Live clock
   ===================================================== */

/* ----------------------
   Storage + Defaults
-----------------------*/
const STORAGE_KEY = "fittrack.session";

const DEFAULT = {
  steps: 6400,
  stepsGoal: 10000,
  caloriesBurned: 380,
  caloriesGoal: 700,
  waterML: 1100,
  waterGoalML: 2000,

  activities: [
    { name: "Morning Run", duration: 30, cal: 240, when: "Morning" },
    { name: "Office Walk", duration: 15, cal: 60, when: "Afternoon" },
    { name: "Evening Yoga", duration: 40, cal: 120, when: "Evening" }
  ],

  meals: {
    breakfast: [{ name: "Oats", cal: 220 }],
    lunch: [{ name: "Grilled Chicken", cal: 420 }],
    dinner: [{ name: "Salad", cal: 180 }]
  },

  weeklyActivities: [3,2,4,1,2,3,2],
  weeklyCalories: [2200,2100,2400,1900,2000,2300,2150]
};

function loadSession() {
  const s1 = sessionStorage.getItem(STORAGE_KEY);
  const s2 = localStorage.getItem(STORAGE_KEY);
  try {
    return s1 ? JSON.parse(s1) : s2 ? JSON.parse(s2) : structuredClone(DEFAULT);
  } catch {
    return structuredClone(DEFAULT);
  }
}

let state = loadSession();

function saveSession() {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ----------------------
   Clock
-----------------------*/
function initClock() {
  const el = document.getElementById("clock");
  if (!el) return;
  function tick() {
    el.textContent = new Date().toLocaleTimeString();
    setTimeout(tick, 1000);
  }
  tick();
}

/* ----------------------
   Dashboard Page Logic
-----------------------*/
function initDashboard() {
  const ringSteps = document.getElementById("stepsRing");
  if (!ringSteps) return; // Not on this page

  // Update meters
  const stepsPct = Math.round((state.steps / state.stepsGoal) * 360);
  ringSteps.style.background = `conic-gradient(var(--accent) ${stepsPct}deg, var(--glass) ${stepsPct}deg)`;
  document.getElementById("stepsVal").textContent = state.steps;
  document.getElementById("stepsGoalText").textContent = `${state.stepsGoal} goal`;

  const calPct = Math.round((state.caloriesBurned / state.caloriesGoal) * 360);
  const calRing = document.getElementById("calRing");
  calRing.style.background = `conic-gradient(var(--accent-2) ${calPct}deg, var(--glass) ${calPct}deg)`;
  document.getElementById("calVal").textContent = state.caloriesBurned;
  document.getElementById("calGoalText").textContent = `${state.caloriesGoal} goal`;

  const waterPct = Math.round((state.waterML / state.waterGoalML) * 360);
  const waterRing = document.getElementById("waterRing");
  waterRing.style.background = `conic-gradient(#34d399 ${waterPct}deg, var(--glass) ${waterPct}deg)`;
  document.getElementById("waterVal").textContent = `${Math.round(state.waterML / 100)}%`;
  document.getElementById("waterGoalText").textContent = `${state.waterGoalML} ml`;

  // Recent activities
  const recent = state.activities.slice(-6).reverse();
  const el = document.getElementById("recentActivities");
  el.innerHTML = recent
    .map(a => `
      <div class="activity-row">
        <div><strong>${a.name}</strong><div class="muted">${a.duration} min • ${a.cal} cal • ${a.when}</div></div>
      </div>`)
    .join("");
}

/* ----------------------
   Activity Page Logic
-----------------------*/
function initActivities() {
  const list = document.getElementById("actList");
  if (!list) return; // Not on this page

  // Render list
  function render(filter = "all") {
    const arr = filter === "all" ? state.activities : state.activities.filter(a => a.when === filter);
    if (!arr.length) {
      list.innerHTML = `<p class='muted'>No activities found.</p>`;
      return;
    }
    list.innerHTML = arr
      .map((a, i) => `
        <div class="activity-row">
          <div><strong>${a.name}</strong><div class="muted">${a.duration} min • ${a.when}</div></div>
          <button class="btn-ghost" data-del="${i}">Delete</button>
        </div>`)
      .join("");

    // delete
    document.querySelectorAll("[data-del]").forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.del);
        const removed = state.activities.splice(idx, 1)[0];
        state.caloriesBurned = Math.max(0, state.caloriesBurned - (removed.cal || 0));
        saveSession();
        render(filter);
      };
    });
  }

  // Filter buttons
  document.querySelectorAll(".filterBtn").forEach(btn => {
    btn.onclick = () => render(btn.dataset.filter);
  });

  render("all");

  /* Add Activity */
  const addBtn = document.getElementById("addActBtn");
  addBtn.onclick = () => {
    const name = document.getElementById("actName").value.trim();
    const dur = Number(document.getElementById("actDur").value);
    const cal = Number(document.getElementById("actCal").value);
    const when = document.getElementById("actWhen").value;

    if (!name || dur <= 0 || isNaN(cal)) {
      showOverlay("<h3>Invalid Input</h3><p>Please enter valid activity values.</p>");
      return;
    }

    state.activities.push({ name, duration: dur, cal, when });
    state.caloriesBurned += cal;
    state.steps += Math.round(dur * 5);
    saveSession();

    document.getElementById("addActivityForm").reset();
    render("all");
    showOverlay("<h3>Activity Added</h3><p>Your activity has been recorded.</p>");
  };
}

/* ----------------------
   Meal Planner Logic
-----------------------*/
function initMeals() {
  const breakfast = document.getElementById("breakfastList");
  if (!breakfast) return; // Not on this page

  function renderMeal(slot) {
    const container = document.getElementById(slot + "List");
    container.innerHTML = state.meals[slot]
      .map((m, i) => `
        <div class="meal-item">
          <div><strong>${m.name}</strong><div class='muted'>${m.cal} cal</div></div>
          <button class='btn-ghost' data-slot='${slot}' data-i='${i}'>Remove</button>
        </div>`)
      .join("");

    container.querySelectorAll("[data-slot]").forEach(btn => {
      btn.onclick = () => {
        const sl = btn.dataset.slot;
        const i = Number(btn.dataset.i);
        state.meals[sl].splice(i, 1);
        saveSession();
        renderMeal(sl);
        updateTotal();
      };
    });
  }

  function addMeal(slot, nameId, calId) {
    const name = document.getElementById(nameId).value.trim();
    const cal = Number(document.getElementById(calId).value);

    if (!name || isNaN(cal) || cal < 0) {
      showOverlay("<h3>Invalid Meal</h3><p>Please enter valid meal data.</p>");
      return;
    }

    state.meals[slot].push({ name, cal });
    saveSession();
    renderMeal(slot);
    updateTotal();
    document.getElementById(nameId).value = "";
    document.getElementById(calId).value = "";
  }

  document.getElementById("addBreakfast").onclick = () => addMeal("breakfast", "newBreakfastName", "newBreakfastCal");
  document.getElementById("addLunch").onclick = () => addMeal("lunch", "newLunchName", "newLunchCal");
  document.getElementById("addDinner").onclick = () => addMeal("dinner", "newDinnerName", "newDinnerCal");

  function updateTotal() {
    const total = [...state.meals.breakfast, ...state.meals.lunch, ...state.meals.dinner]
      .reduce((s, m) => s + m.cal, 0);
    document.getElementById("totalCal").textContent = total;
  }

  renderMeal("breakfast");
  renderMeal("lunch");
  renderMeal("dinner");
  updateTotal();
}

/* ----------------------
   Insights Page Logic
-----------------------*/
function initInsights() {
  const actBars = document.getElementById("actBars");
  if (!actBars) return; // Not on this page

  const maxAct = Math.max(...state.weeklyActivities, 1);
  const maxCal = Math.max(...state.weeklyCalories, 1);

  actBars.innerHTML = state.weeklyActivities
    .map((v, i) => `
      <div class="bar" style="height:${(v / maxAct) * 120 + 20}px">
        <div class="label">D${i + 1}</div>
      </div>
    `)
    .join("");

  const calBars = document.getElementById("calBars");
  calBars.innerHTML = state.weeklyCalories
    .map((v, i) => `
      <div class="bar" style="height:${(v / maxCal) * 120 + 20}px; background:linear-gradient(180deg, var(--accent-2), transparent)">
        <div class="label">D${i + 1}</div>
      </div>
    `)
    .join("");

  document.getElementById("insightDownload").onclick = () => {
    const summary = {
      date: new Date().toISOString(),
      steps: state.steps,
      caloriesBurned: state.caloriesBurned,
      waterML: state.waterML,
      activities: state.activities,
      meals: state.meals
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fittrack-summary.json";
    a.click();
  };
}

/* ----------------------
   Modal Overlay
-----------------------*/
function showOverlay(html) {
  const overlay = document.getElementById("overlay");
  const content = document.getElementById("overlayContent");
  if (!overlay) return;
  content.innerHTML = html;
  overlay.classList.add("show");
}

document.getElementById("closeOverlay")?.addEventListener("click", () => {
  document.getElementById("overlay")?.classList.remove("show");
});

/* ----------------------
   Init All Pages
-----------------------*/
document.addEventListener("DOMContentLoaded", () => {
  initClock();
  initDashboard();
  initActivities();
  initMeals();
  initInsights();
});