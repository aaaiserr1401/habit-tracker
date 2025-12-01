const DAYS = [
  { key: "mon", label: "ПН" },
  { key: "tue", label: "ВТ" },
  { key: "wed", label: "СР" },
  { key: "thu", label: "ЧТ" },
  { key: "fri", label: "ПТ" },
  { key: "sat", label: "СБ" },
  { key: "sun", label: "ВС" }
];

const STORAGE_KEY = "mini-habit-tracker-v1";
const THEME_KEY = "mini-habit-tracker-theme";

let habits = [];
let dragSrcId = null;

const habitNameInput = document.getElementById("habitNameInput");
const habitIconInput = document.getElementById("habitIconInput");
const addHabitBtn = document.getElementById("addHabitBtn");
const habitsList = document.getElementById("habitsList");
const habitTemplate = document.getElementById("habitTemplate");
const iconPresetButtons = document.querySelectorAll(".icon-preset");

const overallProgressBar = document.getElementById("overallProgressBar");
const overallProgressPercent = document.getElementById("overallProgressPercent");
const weeklyText = document.getElementById("weeklyText");

const themeToggle = document.getElementById("themeToggle");
const confettiCanvas = document.getElementById("confettiCanvas");
const ctx = confettiCanvas.getContext("2d");
let confettiPieces = [];
let confettiAnimationId = null;

function resizeCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

class ConfettiPiece {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = Math.random() * confettiCanvas.width;
    this.y = Math.random() * -confettiCanvas.height;
    this.size = 5 + Math.random() * 6;
    this.speedY = 2 + Math.random() * 3;
    this.speedX = -1 + Math.random() * 2;
    this.rotation = Math.random() * 2 * Math.PI;
    this.rotationSpeed = -0.1 + Math.random() * 0.2;
    const colors = ["#22c55e", "#06b6d4", "#4f46e5", "#eab308", "#f97316"];
    this.color = colors[Math.floor(Math.random() * colors.length)];
  }

  update() {
    this.y += this.speedY;
    this.x += this.speedX;
    this.rotation += this.rotationSpeed;

    if (this.y - this.size > confettiCanvas.height) {
      this.reset();
      this.y = -this.size;
    }
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size * 1.4);
    ctx.restore();
  }
}

function startConfetti(durationMs = 2000) {
  const pieceCount = 160;
  confettiPieces = Array.from({ length: pieceCount }, () => new ConfettiPiece());

  if (confettiAnimationId) {
    cancelAnimationFrame(confettiAnimationId);
  }

  let start = null;
  function frame(timestamp) {
    if (!start) start = timestamp;
    const progress = timestamp - start;

    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiPieces.forEach((p) => {
      p.update();
      p.draw();
    });

    if (progress < durationMs) {
      confettiAnimationId = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      confettiPieces = [];
      confettiAnimationId = null;
    }
  }

  confettiAnimationId = requestAnimationFrame(frame);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      habits = parsed;
    }
  } catch (e) {
    console.error("Failed to parse habits from storage", e);
  }
}

function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

function loadTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light") {
    document.body.classList.add("light");
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle("light");
  saveTheme(isLight ? "light" : "dark");
}

function computeHabitProgress(habit) {
  const totalDays = DAYS.length;
  const doneDays = DAYS.filter((d) => habit.days?.[d.key]).length;
  if (totalDays === 0) return 0;
  return Math.round((doneDays / totalDays) * 100);
}

function computeOverallProgress() {
  if (!habits.length) return 0;

  const perHabit = habits.map(computeHabitProgress);
  const sum = perHabit.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / habits.length);
}

function updateOverallProgressUI(triggerConfetti = true) {
  const percent = computeOverallProgress();
  overallProgressPercent.textContent = `${percent}%`;
  overallProgressBar.style.width = `${percent}%`;
  overallProgressBar.classList.add("animate");

  weeklyText.textContent = `Вы выполнили ${percent}% привычек на этой неделе`;

  if (percent === 100 && habits.length && triggerConfetti) {
    startConfetti();
  }
}

function createHabitCard(habit) {
  const node = habitTemplate.content.firstElementChild.cloneNode(true);
  node.dataset.id = habit.id;

  const iconEl = node.querySelector(".habit-icon");
  iconEl.textContent = habit.icon || "★";

  const nameEl = node.querySelector(".habit-name");
  nameEl.textContent = habit.name;

  const daysContainer = node.querySelector(".habit-days");
  daysContainer.innerHTML = "";

  DAYS.forEach((day) => {
    const wrapper = document.createElement("div");
    wrapper.className = "day-checkbox";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.className = "day-input";
    input.id = `${habit.id}-${day.key}`;
    input.checked = Boolean(habit.days?.[day.key]);

    const label = document.createElement("label");
    label.className = "day-label";
    label.setAttribute("for", input.id);
    const dot = document.createElement("span");
    dot.className = "day-dot";
    const text = document.createElement("span");
    text.textContent = day.label;

    label.appendChild(dot);
    label.appendChild(text);

    wrapper.appendChild(input);
    wrapper.appendChild(label);
    daysContainer.appendChild(wrapper);

    input.addEventListener("change", () => {
      const targetHabit = habits.find((h) => h.id === habit.id);
      if (!targetHabit) return;
      if (!targetHabit.days) targetHabit.days = {};
      targetHabit.days[day.key] = input.checked;
      saveState();
      updateHabitProgressUI(node, targetHabit);
      updateOverallProgressUI();
    });
  });

  const deleteBtn = node.querySelector(".delete-button");
  deleteBtn.addEventListener("click", () => {
    habits = habits.filter((h) => h.id !== habit.id);
    saveState();
    node.classList.add("removing");
    node.style.opacity = "0";
    node.style.transform = "translateY(6px)";
    setTimeout(() => {
      node.remove();
      updateOverallProgressUI(false);
    }, 160);
  });

  node.addEventListener("dragstart", (e) => {
    dragSrcId = habit.id;
    node.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", habit.id);
  });

  node.addEventListener("dragend", () => {
    node.classList.remove("dragging");
    document
      .querySelectorAll(".habit-card.drop-target")
      .forEach((c) => c.classList.remove("drop-target"));
  });

  node.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (node.dataset.id !== dragSrcId) {
      node.classList.add("drop-target");
    }
  });

  node.addEventListener("dragleave", () => {
    node.classList.remove("drop-target");
  });

  node.addEventListener("drop", (e) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData("text/plain") || dragSrcId;
    const targetId = node.dataset.id;
    node.classList.remove("drop-target");
    if (!sourceId || !targetId || sourceId === targetId) return;

    const fromIndex = habits.findIndex((h) => h.id === sourceId);
    const toIndex = habits.findIndex((h) => h.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = habits.splice(fromIndex, 1);
    habits.splice(toIndex, 0, moved);
    saveState();
    renderHabits();
  });

  updateHabitProgressUI(node, habit, false);

  return node;
}

function updateHabitProgressUI(cardNode, habit, animate = true) {
  const percent = computeHabitProgress(habit);
  const percentEl = cardNode.querySelector(".habit-progress-percent");
  const bar = cardNode.querySelector(".habit-progress-bar");
  percentEl.textContent = `${percent}%`;
  bar.style.width = `${percent}%`;
  if (animate) {
    bar.classList.add("animate");
  }
}

function renderHabits() {
  habitsList.innerHTML = "";
  habits.forEach((habit) => {
    const card = createHabitCard(habit);
    habitsList.appendChild(card);
  });
  updateOverallProgressUI(false);
}

function addHabit() {
  const name = habitNameInput.value.trim();
  const icon = habitIconInput.value.trim().slice(0, 2);

  if (!name) {
    habitNameInput.focus();
    habitNameInput.classList.add("shake");
    setTimeout(() => habitNameInput.classList.remove("shake"), 300);
    return;
  }

  const newHabit = {
    id: `habit-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    name,
    icon,
    days: {}
  };

  habits.push(newHabit);
  saveState();

  const card = createHabitCard(newHabit);
  card.style.opacity = "0";
  card.style.transform = "translateY(6px)";
  habitsList.appendChild(card);
  requestAnimationFrame(() => {
    card.style.transition = "opacity 170ms ease-out, transform 170ms ease-out";
    card.style.opacity = "1";
    card.style.transform = "translateY(0)";
  });

  habitNameInput.value = "";
  habitIconInput.value = "";
  iconPresetButtons.forEach((btn) => btn.classList.remove("selected"));
  habitNameInput.focus();

  updateOverallProgressUI(false);
}

addHabitBtn.addEventListener("click", addHabit);

habitNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addHabit();
  }
});

habitIconInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addHabit();
  }
});

iconPresetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const icon = btn.dataset.icon || btn.textContent.trim();
    habitIconInput.value = icon;
    habitIconInput.focus();
    iconPresetButtons.forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
  });
});

themeToggle.addEventListener("click", toggleTheme);

loadTheme();
loadState();
renderHabits();
updateOverallProgressUI(false);


