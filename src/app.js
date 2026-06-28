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

const cameraApiBase = "http://localhost:5174";
const cameraState = {
  active: false,
  paused: false,
  timer: null,
  interval: 1500,
  requestId: 0,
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

function formatCameraTime(value) {
  if (!value) {
    return "--";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function setCameraStatus(state, label) {
  const pill = document.querySelector("[data-camera-state]");
  const text = document.querySelector("#cameraStatusText");

  pill.dataset.cameraState = state;
  text.textContent = label;
}

function setCameraError(message) {
  const error = document.querySelector("#cameraError");
  error.textContent = message || "No errors reported.";
}

function setCameraFrameVisible(isVisible) {
  document.querySelector("#cameraFrame").hidden = !isVisible;
  document.querySelector("#cameraFramePlaceholder").hidden = isVisible;
}

function updateCameraStatusFields(status) {
  document.querySelector("#cameraLatestFile").textContent = status.latestFile || "--";
  document.querySelector("#cameraLatestModified").textContent = formatCameraTime(status.latestModified);
  document.querySelector("#cameraLastChecked").textContent = formatCameraTime(status.lastChecked);
  document.querySelector("#cameraFileCount").textContent = String(status.fileCount ?? "--");
  document.querySelector("#cameraFrameStamp").textContent = status.latestFile || "Waiting for upload";
}

function scheduleCameraPoll() {
  window.clearTimeout(cameraState.timer);

  if (!cameraState.active || cameraState.paused) {
    return;
  }

  cameraState.timer = window.setTimeout(refreshCameraPanel, cameraState.interval);
}

async function refreshCameraPanel() {
  if (!cameraState.active) {
    return;
  }

  const requestId = ++cameraState.requestId;

  if (!cameraState.paused) {
    setCameraStatus("loading", "Checking");
  }

  try {
    const response = await fetch(`${cameraApiBase}/api/status`, { cache: "no-store" });
    const status = await response.json();

    if (requestId !== cameraState.requestId) {
      return;
    }

    updateCameraStatusFields(status);

    if (!response.ok || !status.ok) {
      setCameraStatus("error", "Error");
      setCameraError(status.error || "Camera proxy returned an error.");
      setCameraFrameVisible(false);
      return;
    }

    document.querySelector("#cameraFrame").src = `${cameraApiBase}/api/latest-frame?t=${Date.now()}`;
    setCameraFrameVisible(true);
    setCameraStatus(cameraState.paused ? "paused" : "ok", cameraState.paused ? "Paused" : "Connected");
    setCameraError("");
  } catch (error) {
    if (requestId !== cameraState.requestId) {
      return;
    }

    setCameraStatus("error", "Error");
    setCameraError(
      error.message && error.message !== "Load failed"
        ? error.message
        : "Camera proxy is offline. Start it with npm run api on localhost:5174.",
    );
    setCameraFrameVisible(false);
  } finally {
    scheduleCameraPoll();
  }
}

function startCameraPolling() {
  cameraState.active = true;
  setCameraStatus(cameraState.paused ? "paused" : "loading", cameraState.paused ? "Paused" : "Loading");
  refreshCameraPanel();
}

function stopCameraPolling() {
  cameraState.active = false;
  window.clearTimeout(cameraState.timer);
}

function setupCameraControls() {
  const intervalInput = document.querySelector("#cameraInterval");
  const intervalText = document.querySelector("#cameraIntervalText");
  const pauseButton = document.querySelector("#cameraPauseButton");
  const refreshButton = document.querySelector("#cameraRefreshButton");

  intervalInput.addEventListener("input", () => {
    cameraState.interval = Number(intervalInput.value);
    intervalText.textContent = `${(cameraState.interval / 1000).toFixed(cameraState.interval % 1000 ? 2 : 0)}s`;
    scheduleCameraPoll();
  });

  pauseButton.addEventListener("click", () => {
    cameraState.paused = !cameraState.paused;
    pauseButton.textContent = cameraState.paused ? "Resume" : "Pause";
    pauseButton.classList.toggle("active", !cameraState.paused);
    pauseButton.classList.toggle("ghost", cameraState.paused);
    setCameraStatus(cameraState.paused ? "paused" : "loading", cameraState.paused ? "Paused" : "Loading");

    if (cameraState.paused) {
      window.clearTimeout(cameraState.timer);
      return;
    }

    refreshCameraPanel();
  });

  refreshButton.addEventListener("click", () => {
    refreshCameraPanel();
  });
}

function setView(view, activeButton) {
  const normalizedView = view === "private" || view === "camera" ? view : "dashboard";

  document.querySelector("#dashboardView").hidden = normalizedView !== "dashboard";
  document.querySelector("#privateView").hidden = normalizedView !== "private";
  document.querySelector("#cameraView").hidden = normalizedView !== "camera";

  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button === activeButton);
  });

  if (normalizedView === "camera") {
    startCameraPolling();
  } else {
    stopCameraPolling();
  }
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
setupCameraControls();
