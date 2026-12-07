console.log("🔥 THERMADElHI APP.JS LOADED 🔥");
import { coolingZones, nearestWard } from './shared-ui.js';
import { state, admin, selectedWard } from './core/state.js';
import {
  loadWards,
  loadLiveWeather,
  simulateHeatwaveTimeline
} from './core/api.js';
import {
  mapView,
  liveWeatherPanel,
  activeHeatAlerts,
  dashboardView
} from './views/command.js';
import { logicView } from './views/logic.js';
import { resourceView } from './views/resources.js';
import { adminLoginView, governmentControlCentre } from './views/admin.js';

// ===============================
// 🔐 ADMIN AUTHORIZATION
// Credentials moved to server; client stores auth token only
// ===============================
let _adminLogoutBound = false; // ensures one-time binding regardless of view switches

const app = document.querySelector("#app");

function getWardSelect() {
  return document.querySelector("#wardSelect");
}
function getHourSlider() {
  return document.querySelector("#hour");
}
function getTimeLabel() {
  return document.querySelector("#timeLabel");
}


function updateMapLiveClock() {
  const dateElement = document.querySelector("#mapLiveDate");
  const timeElement = document.querySelector("#mapLiveTime");

  if (!dateElement || !timeElement) return;

  const now = new Date();

  const dateFormatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  const timeFormatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });

  dateElement.textContent = dateFormatter
    .format(now)
    .toUpperCase();

  timeElement.textContent = timeFormatter.format(now);
}


window.focusCoolingZone = (wardId) => {
  state.selectedWardId = wardId;
  state.currentView = "map";

  if (getWardSelect()) {
    getWardSelect().value = wardId;
  }

  render();

  setTimeout(() => {
    const ward = state.wards.find((w) => w.id === wardId);

    if (ward && state.leafletMap) {
      state.leafletMap.setView(
        [ward.lat, ward.lng],
        14,
        {
          animate: true,
          duration: 1
        }
      );
    }
  }, 300);
};


function initialiseRealMap() {
  // Clean up existing maps
  if (state.leafletMap) {
    state.leafletMap.remove();
    state.leafletMap = null;
  }
  if (state.maplibreMap) {
    state.maplibreMap.remove();
    state.maplibreMap = null;
  }

  const container = document.getElementById("realMap");
  if (!container) return;

  if (state.mapMode === "3d") {
    initialise3DMap();
    return;
  }

  // 2D Map (Leaflet)
  state.leafletMap = L.map("realMap", {
    zoomControl: true
  }).setView([28.6139, 77.209], 11);

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors"
    }
  ).addTo(state.leafletMap);

  state.wards.forEach((ward) => {
    const a = ward.assessment;

    let simulatedHTSI = a.htsi;
    let simulatedWBGT = a.metrics.wbgt;
    let simulatedLabel = a.tier.label;
    let simulatedColor = a.tier.color;

    if (state.heatwaveSimulation) {
      simulatedHTSI = Math.min(
        100,
        Math.round(a.htsi + 25)
      );
      simulatedWBGT = Math.min(
        50,
        Number(a.metrics.wbgt) + 5
      );
      if (simulatedHTSI >= 85) {
        simulatedLabel = "Extreme";
        simulatedColor = "#ff1744";
      } else if (simulatedHTSI >= 65) {
        simulatedLabel = "High";
        simulatedColor = "#ff6d00";
      } else {
        simulatedLabel = "Moderate";
        simulatedColor = "#ffc107";
      }
    }

    const marker = L.circleMarker(
      [ward.lat, ward.lng],
      {
        radius: state.heatwaveSimulation ? 13 : 10,
        color: "#ffffff",
        weight: state.heatwaveSimulation ? 2 : 1,
        fillColor: simulatedColor,
        fillOpacity: 0.9
      }
    ).addTo(state.leafletMap);

    marker.bindPopup(`
      <b>${ward.name}</b><br>
      HTSI: ${simulatedHTSI}/100<br>
      WBGT: ${simulatedWBGT}°C<br>
      ${simulatedLabel} risk
      ${state.heatwaveSimulation ? "<br><br><b>🔥 HEATWAVE SIMULATION</b>" : ""}
    `);

    marker.on("click", () => {
      state.selectedWardId = ward.id;
      if (getWardSelect()) getWardSelect().value = ward.id;
      render();
    });
  });

  coolingZones.forEach((zone) => {
    const marker = L.marker([zone.lat, zone.lng]).addTo(state.leafletMap);
    marker.bindPopup(`
      <b>❄ ${zone.name}</b><br>
      ${zone.type}<br>
      <button onclick="window.focusCoolingZone('${zone.wardId}')">Show ward risk</button>
    `);
  });
}

function initialise3DMap() {
  const container = document.getElementById("realMap");
  if (!container) return;

  // Load maplibre-gl dynamically
  if (typeof maplibregl === "undefined") {
    // Inject maplibre-gl CSS if not present
    if (!document.querySelector('link[href*="maplibre-gl"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
      document.head.appendChild(link);
    }

    // Load maplibre-gl JS
    const script = document.createElement("script");
    script.src = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
    script.onload = () => {
      create3DMap();
    };
    document.head.appendChild(script);
  } else {
    create3DMap();
  }

  function create3DMap() {
    state.maplibreMap = new maplibregl.Map({
      container: "realMap",
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [77.209, 28.6139],
      zoom: 10.5,
      pitch: 55,
      bearing: -15
    });

    state.maplibreMap.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    // Add ward circles as a GeoJSON source
    const wardFeatures = state.wards.map((ward) => {
      const a = ward.assessment;
      let color = a.tier.color;
      if (state.heatwaveSimulation) {
        const simulatedHTSI = Math.min(100, Math.round(a.htsi + 25));
        if (simulatedHTSI >= 85) color = "#ff1744";
        else if (simulatedHTSI >= 65) color = "#ff6d00";
        else color = "#ffc107";
      }
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: [ward.lng, ward.lat] },
        properties: {
          name: ward.name,
          htsi: a.htsi,
          wbgt: a.metrics.wbgt,
          label: a.tier.label,
          color: color
        }
      };
    });

    state.maplibreMap.on("load", () => {
      state.maplibreMap.addSource("wards", {
        type: "geojson",
        data: { type: "FeatureCollection", features: wardFeatures }
      });

      state.maplibreMap.addLayer({
        id: "ward-circles",
        type: "circle",
        source: "wards",
        paint: {
          "circle-radius": 10,
          "circle-color": ["get", "color"],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff"
        }
      });

      // Add cooling centres
      const coolingFeatures = coolingZones.map((zone) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [zone.lng, zone.lat] },
        properties: { name: zone.name, type: zone.type }
      }));

      state.maplibreMap.addSource("cooling", {
        type: "geojson",
        data: { type: "FeatureCollection", features: coolingFeatures }
      });

      state.maplibreMap.addLayer({
        id: "cooling-markers",
        type: "symbol",
        source: "cooling",
        layout: {
          "icon-image": "hospital",
          "icon-size": 0.8,
          "icon-allow-overlap": true
        }
      });

      // Add click handler for wards
      state.maplibreMap.on("click", "ward-circles", (e) => {
        const wardId = state.wards.find(w => w.name === e.features[0].properties.name)?.id;
        if (wardId) {
          state.selectedWardId = wardId;
          const ws = getWardSelect();
          if (ws) ws.value = wardId;
          render();
        }
      });

      state.maplibreMap.on("mouseenter", "ward-circles", () => {
        state.maplibreMap.getCanvas().style.cursor = "pointer";
      });
      state.maplibreMap.on("mouseleave", "ward-circles", () => {
        state.maplibreMap.getCanvas().style.cursor = "";
      });
    });
  }
}

function bindEvents() {
  document.querySelectorAll(".sidebar-nav .nav-item").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const view = link.dataset.view;
      if (!view) return;
      state.currentView = view;
      render();
    });
  });

  /* Click sidebar brand/logo → landing page */
  const brand = document.querySelector(".sidebar-brand");
  if (brand && !brand.dataset.bound) {
    brand.style.cursor = "pointer";
    brand.addEventListener("click", () => {
      window.location.href = "/";
    });
    brand.dataset.bound = "true";
  }

  if (!_adminLogoutBound) {
    const logout = document.querySelector("#adminLogoutBtn");
    if (logout) {
      logout.onclick = () => {
        admin.authorized = false;
        admin.token = null;
        state.currentView = "dashboard";
        render();
      };
      _adminLogoutBound = true;
    }
  }

  document.querySelectorAll("[data-alert-view]").forEach((button) => {
    button.addEventListener("click", () => {
      const wardId = button.dataset.alertView;
      state.selectedWardId = wardId;
      state.currentView = "map";
      if (getWardSelect()) getWardSelect().value = wardId;
      render();
    });
  });

  document.querySelectorAll("[data-ward-row]").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedWardId = row.dataset.wardRow;
      state.currentView = "map";
      if (getWardSelect()) getWardSelect().value = state.selectedWardId;
      render();
    });
  });

  const thermaAIButton = document.querySelector("#thermaAIButton");
  const thermaAIChat = document.querySelector("#thermaAIChat");
  const thermaAIClose = document.querySelector("#thermaAIClose");
  const thermaAISend = document.querySelector("#thermaAISend");
  const thermaAIInput = document.querySelector("#thermaAIInput");

  if (thermaAIButton && thermaAIChat) {
    thermaAIButton.onclick = () => {
      thermaAIChat.classList.toggle("open");
      if (thermaAIChat.classList.contains("open")) {
        thermaAIInput?.focus();
      }
    };
  }
  if (thermaAIClose) {
    thermaAIClose.onclick = () => { thermaAIChat?.classList.remove("open"); };
  }

  function sendThermaAIMessage(text) {
    if (!text || !text.trim()) return;
    const messages = document.querySelector("#thermaAIMessages");
    if (!messages) return;

    const userMessage = document.createElement("div");
    userMessage.className = "therma-ai-message user";
    userMessage.textContent = text;
    messages.appendChild(userMessage);
    thermaAIInput.value = "";
    messages.scrollTop = messages.scrollHeight;

    const typingMessage = document.createElement("div");
    typingMessage.className = "therma-ai-message ai";
    typingMessage.innerHTML = `<div class="message-label">THERMAAI</div>Analysing dashboard data...`;
    messages.appendChild(typingMessage);
    messages.scrollTop = messages.scrollHeight;

    fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, context: { selectedWard: selectedWard(), currentHour: state.hour } })
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "AI request failed");
        return data;
      })
      .then((data) => {
        typingMessage.innerHTML = `<div class="message-label">THERMAAI</div>${data.answer.replace(/\n/g, "<br>")}`;
      })
      .catch((error) => {
        console.error(error);
        typingMessage.innerHTML = `<div class="message-label">THERMAAI</div>Unable to connect to the AI service right now.`;
      });
  }

  if (thermaAISend) {
    thermaAISend.onclick = () => { sendThermaAIMessage(thermaAIInput?.value); };
  }
  if (thermaAIInput) {
    thermaAIInput.onkeydown = (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        sendThermaAIMessage(thermaAIInput.value);
      }
    };
  }
  document.querySelectorAll(".ai-suggestion").forEach((button) => {
    button.onclick = () => { sendThermaAIMessage(button.textContent.trim()); };
  });

  const issueGovAlert = document.querySelector("#issueGovAlert");
  if (issueGovAlert) {
    issueGovAlert.addEventListener("click", async () => {
      const wardId = document.querySelector("#govAlertWard")?.value;
      const level = document.querySelector("#govAlertLevel")?.value;
      const message = document.querySelector("#govAlertMessage")?.value;
      const ward = state.wards.find((item) => item.id === wardId);
      if (!ward) return;
      issueGovAlert.disabled = true;
      issueGovAlert.textContent = "ISSUING...";
      try {
        console.log("Government alert issued:", { ward: ward.name, level, message });
        showGpsStatus(`Official ${level} heat alert issued for ${ward.name}.`, "success");
      } catch (err) {
        showGpsStatus("Failed to issue alert. Try again.", "error");
      } finally {
        issueGovAlert.disabled = false;
        issueGovAlert.textContent = "🚨 ISSUE HEAT ALERT";
      }
    });
  }

  document.querySelectorAll("[data-gov-ward]").forEach((button) => {
    button.addEventListener("click", () => {
      const wardId = button.dataset.govWard;
      state.selectedWardId = wardId;
      state.currentView = "map";
      const ws = getWardSelect();
      if (ws) ws.value = wardId;
      render();
    });
  });

  const adminLoginBtn = document.querySelector("#adminLoginBtn");
  if (adminLoginBtn) {
    adminLoginBtn.onclick = async () => {
      const id = document.querySelector("#adminId")?.value.trim();
      const password = document.querySelector("#adminPassword")?.value;
      const errorBox = document.querySelector("#adminAuthError");
      if (!id || !password) {
        if (errorBox) errorBox.textContent = "Please enter both ID and password.";
        return;
      }
      try {
        const response = await fetch("/api/auth/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, password })
        });
        const data = await response.json();
        if (data.ok && data.token) {
          admin.authorized = true;
          admin.token = data.token;
          console.log("🔐 ADMIN AUTHORIZATION SUCCESSFUL");
          state.currentView = "admin";
          render();
        } else {
          if (errorBox) errorBox.textContent = "❌ Invalid official ID or password.";
          console.log("🚫 UNAUTHORIZED ADMIN ACCESS");
        }
      } catch (err) {
        if (errorBox) errorBox.textContent = "⚠ Connection error. Please try again.";
        console.error("Admin auth error:", err);
      }
    };
  }

}

function setActiveTab() {
  document.querySelectorAll(".nav-option").forEach((button) => {
    const view = button.dataset.view;
    if (view === "admin" && !admin.authorized) {
      button.disabled = true;
      return;
    }
    button.disabled = false;
    button.classList.toggle("active", view === state.currentView);
  });
}

function getViewContent() {
  switch (state.currentView) {
    case "map": return mapView();
    case "dashboard": return dashboardView();
    case "logic": return logicView();
    case "resources": return resourceView();
    case "admin": return admin.authorized ? governmentControlCentre() : adminLoginView();
    default: return mapView();
  }
}

function dashboardLayout(viewHtml) {
  const pageTitles = {
    map: "Intelligence Map",
    dashboard: "Situation Dashboard",
    logic: "Risk Logic",
    resources: "Cooling Resources",
    admin: "Command Centre"
  };

  return `
    <div class="dashboard-layout">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <span class="wordmark">therma<span>engine</span></span>
          <small style="font-size: var(--text-xs); color: var(--text-muted); font-family: var(--font-outlier);">DELHI NCR HEAT COMMAND</small>
        </div>
        <nav class="sidebar-nav" role="navigation" aria-label="Dashboard navigation">
          <a class="nav-item ${state.currentView === 'map' ? 'active' : ''}" href="#" data-view="map" role="menuitem"><span aria-hidden="true">🗺</span> Intelligence Map</a>
          <a class="nav-item ${state.currentView === 'dashboard' ? 'active' : ''}" href="#" data-view="dashboard" role="menuitem"><span aria-hidden="true">📊</span> Situation Dashboard</a>
          <a class="nav-item ${state.currentView === 'logic' ? 'active' : ''}" href="#" data-view="logic" role="menuitem"><span aria-hidden="true">⚙</span> Risk Logic</a>
          <a class="nav-item ${state.currentView === 'resources' ? 'active' : ''}" href="#" data-view="resources" role="menuitem"><span aria-hidden="true">❄</span> Cooling Resources</a>
          <a class="nav-item ${state.currentView === 'admin' ? 'active' : ''}" href="#" data-view="admin" role="menuitem"><span aria-hidden="true">🔐</span> Command Centre</a>
        </nav>
        <div class="sidebar-footer">
          <div class="sidebar-footer-label">LAST UPDATE</div>
          <div class="sidebar-footer-time" id="sidebarTime">--:--:--</div>
        </div>
      </aside>

      <div class="content">
        <header class="content-header" role="banner">
          <div class="content-header-left">
            <h1 id="pageTitle" style="font-family: var(--font-display); font-size: var(--text-lg); letter-spacing: -0.02em;">${pageTitles[state.currentView] || "Dashboard"}</h1>
          </div>
          <div class="content-header-right" style="display: flex; align-items: center; gap: var(--space-md);">
            <div class="header-clock">
              <div class="header-clock-label">LIVE · DELHI IST</div>
              <div id="headerLiveTime" class="header-clock-time">--:--:--</div>
            </div>
            <button id="simulate" class="btn btn--ghost" title="Heatwave simulation" style="min-height: 40px; padding: 0 var(--space-md);">🔥</button>
            <button id="locateMe" class="btn btn--ghost" title="Locate me" style="min-height: 40px; padding: 0 var(--space-md);">📍</button>
            <button id="export" class="btn btn--ghost" title="Export GeoJSON" style="min-height: 40px; padding: 0 var(--space-md);">⬇</button>
            <button id="thermaAIButton" class="btn btn--primary" style="min-height: 40px; padding: 0 var(--space-md);">🤖 ThermaAI</button>
          </div>
        </header>
        <main class="content-main" id="app-main" role="main">${viewHtml}</main>
      </div>
    </div>
  `;
}

function updateSidebarClock() {
  const el = document.querySelector("#sidebarTime");
  const headerEl = document.querySelector("#headerLiveTime");
  if (!el && !headerEl) return;
  const now = new Date();
  const timeFormatter = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const timeStr = timeFormatter.format(now);
  if (el) el.textContent = timeStr;
  if (headerEl) headerEl.textContent = timeStr;
}

function render() {
  const viewHtml = getViewContent();
  app.innerHTML = dashboardLayout(viewHtml);

  updateSidebarClock();
  if (!state._sidebarClockTimer) {
    state._sidebarClockTimer = setInterval(updateSidebarClock, 1000);
  }

  bindEvents();
  bindWardSelect();
  bindHourSlider();

  if (state.currentView === "map") {
    initialiseRealMap();
  } else {
    if (state._mapClockTimer) { clearInterval(state._mapClockTimer); state._mapClockTimer = null; }
  }

  const map2dBtn = document.querySelector("#map2dBtn");
  const map3dBtn = document.querySelector("#toggle3d");
  if (map2dBtn) {
    map2dBtn.addEventListener("click", () => {
      state.mapMode = "2d";
      initialiseRealMap();
      map2dBtn.classList.add("active");
      map3dBtn.classList.remove("active");
    });
  }
  if (map3dBtn) {
    map3dBtn.addEventListener("click", () => {
      state.mapMode = "3d";
      initialiseRealMap();
      map3dBtn.classList.add("active");
      map2dBtn.classList.remove("active");
    });
  }

  // Header buttons: Simulation, Export, ThermaAI
  const simulateBtn = document.querySelector("#simulate");
  if (simulateBtn && !simulateBtn.dataset.bound) {
    simulateBtn.addEventListener("click", async () => {
      simulateBtn.disabled = true;
      simulateBtn.textContent = "⏳";
      await simulateHeatwaveTimeline();
      showToast("🔥 HEATWAVE SIMULATION COMPLETE");
      simulateBtn.disabled = false;
      simulateBtn.textContent = "🔥";
    });
    simulateBtn.dataset.bound = "true";
  }

  const locateBtn = document.querySelector("#locateMe");
  if (locateBtn && !locateBtn.dataset.bound) {
    locateBtn.addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("Location is unavailable — it only works over HTTPS or localhost.", "error");
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          state.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          const closest = nearestWard(state.wards, pos.coords.latitude, pos.coords.longitude);
          if (closest) {
            state.selectedWardId = closest.id;
            const ws = getWardSelect();
            if (ws) ws.value = closest.id;
            render();
          }
          showToast(`📍 Location found · Nearest ward: ${closest?.name || "Delhi NCR"}`, "success");
        },
        (err) => {
          if (err.code === 1) {
            showToast("🔒 Location is BLOCKED for this site. Click the lock icon in the address bar → Site settings → Location → Allow, then reload.", "error");
          } else {
            showToast("GPS unavailable. Check device location settings and try again.", "error");
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
      );
    });
    locateBtn.dataset.bound = "true";
  }

  const exportBtn = document.querySelector("#export");
  if (exportBtn && !exportBtn.dataset.bound) {
    exportBtn.addEventListener("click", () => {
      window.open(`/api/export/geojson?hour=${state.hour}`, "_blank");
    });
    exportBtn.dataset.bound = "true";
  }

  // Ward dossier buttons (in shared-ui.js rendered HTML)
  const broadcastBtn = document.querySelector("#broadcastWardAlert");
  if (broadcastBtn && !broadcastBtn.dataset.bound) {
    broadcastBtn.addEventListener("click", () => {
      const ward = selectedWard();
      if (!ward) return;
      const message = `Heat alert for ${ward.name}: ${ward.assessment?.tier?.label || "Elevated"} risk (HTSI ${ward.assessment?.htsi || "N/A"}). Seek cooling centres.`;
      showToast(`📢 Alert broadcast for ${ward.name}`, "success");
      console.log("Broadcast:", message);
    });
    broadcastBtn.dataset.bound = "true";
  }

  const downloadBtn = document.querySelector("#downloadWardDossier");
  if (downloadBtn && !downloadBtn.dataset.bound) {
    downloadBtn.addEventListener("click", () => {
      const ward = selectedWard();
      if (!ward) return;
      const data = JSON.stringify({ ward, assessment: ward.assessment }, null, 2);
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${ward.id}-dossier.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
    downloadBtn.dataset.bound = "true";
  }
}

function bindWardSelect() {
  const ws = getWardSelect();
  if (ws && !ws.dataset.bound) {
    ws.addEventListener("change", (event) => {
      state.selectedWardId = event.target.value;
      render();
    });
    ws.dataset.bound = "true";
  }
}

function bindHourSlider() {
  const hs = getHourSlider();
  const tl = getTimeLabel();
  if (hs && !hs.dataset.bound) {
    hs.addEventListener("input", async (event) => {
      state.hour = Number(event.target.value);
      if (tl) tl.textContent = `${String(state.hour).padStart(2, "0")}:00 IST`;
      await loadWards();
    });
    hs.dataset.bound = "true";
  }
}

function showToast(message, type = "info") {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  const colors = { info: "rgba(66, 217, 255, 0.45)", success: "rgba(0, 255, 150, 0.55)", warning: "rgba(255, 180, 0, 0.55)", error: "rgba(255, 70, 70, 0.55)" };
  const dots = { info: "#00d9ff", success: "#00ff96", warning: "#ffb400", error: "#ff4646" };
  toast.innerHTML = `<div class="gps-status ${type}" style="border-color: ${colors[type]}"><span class="gps-status-dot" style="background: ${dots[type]}"></span>${message}</div>`;
  toast.classList.add("show");

  if (state._toastTimer) clearTimeout(state._toastTimer);
  state._toastTimer = setTimeout(() => {
    toast.classList.remove("show");
    state._toastTimer = null;
  }, 6000);
}

// Backwards-compatible alias
const showGpsStatus = showToast;

state._weatherPollTimer = setInterval(loadLiveWeather, 60 * 1000);

// Expose render globally for external access (e.g., 3D map click handlers)
window.render = render;

async function initialiseApp() {
  await loadLiveWeather();
  await loadWards();
  state._mapClockTimer = setInterval(updateMapLiveClock, 1000);
}
initialiseApp()
  .then(() => { console.log("ThermaEngine: app initialization complete."); })
  .catch((error) => { console.error("ThermaEngine: app initialization failed:", error); });