const categories = [
  {
    name: "Faults",
    color: "#ff2e7a",
    items: [
      ["BOOT", 7],
      ["WDT", 9],
      ["HARD", 12],
      ["IRQ", 21],
    ],
  },
  {
    name: "Buses",
    color: "#82ff37",
    items: [
      ["UART", 68],
      ["SPI", 26],
      ["I2C", 35],
      ["CAN", 11],
      ["USB", 14],
    ],
  },
  {
    name: "Signals",
    color: "#4fb7ff",
    items: [
      ["ADC", 44],
      ["DMA", 18],
      ["TIM", 58],
      ["PWM", 32],
    ],
  },
  {
    name: "Storage",
    color: "#8277ff",
    items: [
      ["CSV", 82],
      ["JSON", 47],
      ["RAW", 91],
      ["BACK", 8],
    ],
  },
];

const telemetry = [
  ["UART2", "98%", "ok"],
  ["ADC DMA", "74%", "warn"],
  ["I2C Bus", "91%", "ok"],
  ["Power", "3.29V", "ok"],
  ["Temp", "37C", "idle"],
  ["Parser", "14ms", "ok"],
];

const boards = [
  ["N", "Nucleo-F446", "42.5h", "online"],
  ["B", "BluePill", "16.8h", "online"],
  ["D", "Discovery", "9.4h", "warn"],
  ["S", "SensorHub", "21.2h", "online"],
  ["L", "LogicProbe", "offline", "offline"],
  ["A", "ADC-Rig", "7.1h", "warn"],
];

const labQueue = [
  ["RX", "UART frames decoded", "1,928 lines", "#4fb7ff"],
  ["ADC", "Sampling tests", "3 captures saved", "#ff2e7a"],
  ["BUG", "Faults triaged", "2 still open", "#5490ff"],
  ["CLK", "Clock checks", "PLL config stable", "#82ff37"],
];

const privateSections = [
  {
    title: "Study Plan",
    label: "Private sample",
    body: "STM32 interrupt review, DMA circular buffer notes, parser cleanup, firmware interview prep.",
    meta: "4 active items",
  },
  {
    title: "Personal Notes",
    label: "Private sample",
    body: "Raw thoughts, daily notes, project decisions, and private planning records stay here.",
    meta: "Local mock data",
  },
  {
    title: "Gym Plan",
    label: "Private sample",
    body: "Push, pull, legs, cardio blocks, recovery reminders, and weekly progress notes.",
    meta: "3 sessions planned",
  },
  {
    title: "Private STM32 Logs",
    label: "Future Supabase",
    body: "Real board captures and personal debug records live behind login instead of the public dashboard.",
    meta: "Import/export ready",
  },
];

const stateColors = {
  online: "#00e796",
  ok: "#00e796",
  warn: "#f2b900",
  idle: "#4fb7ff",
  offline: "#ff6262",
};

function renderCategories() {
  const container = document.querySelector("#categoryRows");

  container.innerHTML = categories
    .map(
      (category) => `
        <div class="category-row">
          <div class="category-name" style="color: ${category.color}">${category.name}</div>
          <div class="category-items">
            ${category.items
              .map(
                ([code, count]) => `
                  <div class="data-chip" data-code="${code}" style="--chip-color: ${category.color}">
                    <span>${count}</span>
                  </div>
                `,
              )
              .join("")}
          </div>
        </div>
      `,
    )
    .join("");
}

function renderTelemetry() {
  const container = document.querySelector("#telemetryLanes");

  container.innerHTML = telemetry
    .map(
      ([label, value, state]) => `
        <div class="telemetry-lane">
          <span class="status-dot" style="--state-color: ${stateColors[state]}"></span>
          <strong>${label}</strong>
          <em>${value}</em>
        </div>
      `,
    )
    .join("");
}

function renderBoards() {
  const container = document.querySelector("#boardStrip");

  container.innerHTML = boards
    .map(
      ([initial, name, runtime, state]) => `
        <article class="board-node">
          <div class="device-avatar" style="--state-color: ${stateColors[state]}">${initial}</div>
          <div>
            <strong>${name}</strong>
            <span>${runtime}</span>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderLabQueue() {
  const container = document.querySelector("#labQueue");

  container.innerHTML = labQueue
    .map(
      ([code, title, detail, color]) => `
        <article class="queue-card" style="--queue-color: ${color}">
          <div class="block-icon">${code}</div>
          <div>
            <strong>${title}</strong>
            <span>${detail}</span>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderPrivateSections() {
  const container = document.querySelector("#privateCards");

  container.innerHTML = privateSections
    .map(
      (section) => `
        <article class="private-card">
          <div class="card-title-row">
            <h2>${section.title}</h2>
            <span>${section.label}</span>
          </div>
          <p>${section.body}</p>
          <small>${section.meta}</small>
        </article>
      `,
    )
    .join("");
}

function setView(view, activeButton) {
  const isPrivate = view === "private";

  document.querySelector("#dashboardView").hidden = isPrivate;
  document.querySelector("#privateView").hidden = !isPrivate;

  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button === activeButton);
  });
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    setView(button.dataset.view, button);
  });
});

renderCategories();
renderTelemetry();
renderBoards();
renderLabQueue();
renderPrivateSections();
