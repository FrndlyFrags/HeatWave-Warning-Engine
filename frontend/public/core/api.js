/* All network access, in one place. Each function mutates the shared
   `state` object exactly as the old app.js module-level functions did. */
import { state } from "./state.js";

/* GET /api/wards?hour=N → state.wards (array). Caller owns re-render. */
export async function loadWards() {
  const response = await fetch(`/api/wards?hour=${state.hour}`);
  state.wards = await response.json();

  const ws = document.querySelector("#wardSelect");
  if (ws) {
    ws.innerHTML = state.wards
      .map((ward) => `<option value="${ward.id}">${ward.name}</option>`)
      .join("");
    ws.value = state.selectedWardId;
  }

  if (typeof window.render === "function") window.render();
}

/* GET /api/weather → state.weather / state.weatherError. Tolerates the
   API being unreachable: never throws. */
export async function loadLiveWeather() {
  state.weatherLoading = true;
  state.weatherError = null;

  try {
    const response = await fetch("/api/weather");
    if (!response.ok) throw new Error("Weather request failed");
    const data = await response.json();
    if (!data.ok) throw new Error(data.error || "Weather unavailable");
    state.weather = data;
  } catch (error) {
    console.error("Live weather error:", error);
    state.weatherError = "Live weather unavailable";
  } finally {
    state.weatherLoading = false;
  }
}

/* Heatwave simulation: walk the hour slider 0..now, refetching wards at
   each step. Preserves the old cadence (700ms/step). */
export async function simulateHeatwaveTimeline() {
  const currentHour = new Date().getHours();
  state.heatwaveSimulation = true;

  for (let hour = 0; hour <= currentHour; hour++) {
    state.hour = hour;

    const hs = document.querySelector("#hour");
    const tl = document.querySelector("#timeLabel");
    if (hs) hs.value = hour;
    if (tl)
      tl.textContent = `${String(hour).padStart(2, "0")}:00 IST · 🔥 HEATWAVE SIMULATION`;

    const response = await fetch(`/api/wards?hour=${hour}`);
    state.wards = await response.json();

    const ws = document.querySelector("#wardSelect");
    if (ws) {
      ws.innerHTML = state.wards
        .map((ward) => `<option value="${ward.id}">${ward.name}</option>`)
        .join("");
      ws.value = state.selectedWardId;
    }

    if (typeof window.render === "function") window.render();
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
}
