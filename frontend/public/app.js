console.log("🔥 THERMADElHI APP.JS LOADED 🔥");
import {
  coolingZones,
  distanceInKm,
  nearestCoolingZone,
  nearestWard,
  riskBadge,
  wardDossier,
  calculateHeatRisk
} from './shared-ui.js';

const state = {
  wards: [],
  selectedWardId: "DEL-MCD-064",
  hour: 14,
  currentView: "map",
  mapMode: "2d", // '2d' | '3d'
  heatwaveSimulation: false,
  leafletMap: null,
  maplibreMap: null,
  userMarker: null,

  // Live weather
  weather: null,
  weatherLoading: false,
  weatherError: null,
  userLocation: null,
  gpsWatchId: null,
  gpsRetryTimer: null,
  lastRiskAlertWard: null,

  // Timers — tracked for cleanup
  _mapClockTimer: null,
  _weatherPollTimer: null,
  _sidebarClockTimer: null,
};

// ===============================
// 🔐 ADMIN AUTHORIZATION
// Credentials moved to server; client stores auth token only
// ===============================

let adminAuthorized = false;
let adminToken = null;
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

function selectedWard() {
  return state.wards.find((ward) => ward.id === state.selectedWardId);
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

function mapView() {
  const is3d = state.mapMode === "3d";
  return `
    <div class="panel map-panel panel-full">
      <div class="panel-header">
        <div class="panel-title-row">
          <span class="panel-eyebrow">${is3d ? "MAPLIBRE GL · DELHI NCR" : "LIVE OPENSTREETMAP · DELHI NCR"}</span>
          <h2 class="panel-title">Heat Risk Intelligence Map</h2>
          <p class="panel-subtitle">Ward-level thermal stress, population exposure and cooling infrastructure</p>
        </div>
        <div class="map-switch">
          <button id="map2dBtn" class="map-switch-btn ${!is3d ? "active" : ""}" type="button">2D MAP</button>
          <button id="toggle3d" class="map-switch-btn ${is3d ? "active" : ""}" type="button">3D MAP</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <div class="real-map-wrapper">
          <div class="map-live-clock">
            <div class="map-clock-status">
              <span class="map-clock-dot"></span> LIVE TIME
            </div>
            <div id="mapLiveDate">-- --- ----</div>
            <div id="mapLiveTime">--:--:--</div>
            <div class="map-clock-zone">DELHI · IST (UTC+5:30)</div>
          </div>
          <div id="realMap" class="map-container"></div>
          <div class="map-status-badge">
            <span class="map-status-dot"></span> LIVE WARD RISK
          </div>
          <div class="map-legend">
            <div class="map-legend-title">HEAT RISK</div>
            <div class="map-legend-item"><span class="map-legend-dot normal"></span> Normal</div>
            <div class="map-legend-item"><span class="map-legend-dot moderate"></span> Moderate</div>
            <div class="map-legend-item"><span class="map-legend-dot high"></span> High</div>
            <div class="map-legend-item"><span class="map-legend-dot extreme"></span> Extreme</div>
            <div class="map-legend-item"><span class="map-legend-dot cooling"></span> Cooling Centre</div>
          </div>
        </div>
        <div class="map-caption" style="padding: var(--space-md) var(--space-lg); border-top: 1px solid var(--border-color);">
          © OpenStreetMap contributors · Ward circles show calculated heat risk · ❄ markers indicate cooling centres and hospitals
        </div>
      </div>
    </div>

    <div class="ward-dossier panel-full">
      ${wardDossier(selectedWard())}
    </div>
  `;
}

function liveWeatherPanel() {
  if (state.weatherLoading) {
    return `
      <section class="panel panel-full">
        <div class="panel-header">
          <div class="panel-title-row">
            <span class="panel-eyebrow">LIVE WEATHER · DELHI</span>
            <h3 class="panel-title">Loading live weather...</h3>
          </div>
        </div>
      </section>
    `;
  }

  if (state.weatherError || !state.weather) {
    return `
      <section class="panel panel-full">
        <div class="panel-header">
          <div class="panel-title-row">
            <span class="panel-eyebrow">LIVE WEATHER · DELHI</span>
            <h3 class="panel-title">Weather unavailable</h3>
            <p class="panel-subtitle">Unable to retrieve live weather data.</p>
          </div>
        </div>
      </section>
    `;
  }

  const weather = state.weather.current;

  return `
    <section class="panel panel-full live-weather">
      <div class="panel-header">
        <div class="panel-title-row">
          <span class="panel-eyebrow">LIVE WEATHER · DELHI</span>
          <h3 class="panel-title">Current environmental conditions</h3>
        </div>
      </div>
      <div class="panel-body">
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">TEMPERATURE</div>
            <div class="kpi-value">${weather.temperature ?? "--"}°<span class="kpi-unit">C</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">HUMIDITY</div>
            <div class="kpi-value">${weather.humidity ?? "--"}<span class="kpi-unit">%</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">WIND SPEED</div>
            <div class="kpi-value">${weather.windSpeed ?? "--"}<span class="kpi-unit">km/h</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">SOLAR RADIATION</div>
            <div class="kpi-value">${weather.solarRadiation ?? "--"}<span class="kpi-unit">W/m²</span></div>
          </div>
        </div>
        <p class="weather-meta" style="margin-top: var(--space-md); font-size: var(--text-sm); color: var(--text-muted); font-family: var(--font-outlier);">
          Source: ${state.weather.source} · Updated: ${weather.timestamp || "Unknown"} IST
        </p>
      </div>
    </section>
  `;
}

function activeHeatAlerts() {
  const alerts = [...state.wards]
    .filter((ward) => {
      return Number(ward.assessment?.tier?.level || 0) >= 3;
    })
    .sort((a, b) => {
      return (
        Number(b.assessment?.tier?.level || 0) -
        Number(a.assessment?.tier?.level || 0)
      ) || (
        Number(b.assessment?.htsi || 0) -
        Number(a.assessment?.htsi || 0)
      );
    });

  if (alerts.length === 0) {
    return `
      <section class="panel alert-panel panel-full">
        <div class="alert-header">
          <div class="alert-title-row">
            <div class="panel-eyebrow">HEATWAVE MONITORING</div>
            <h2 class="panel-title">Active Heat Alerts</h2>
            <p class="panel-subtitle">Wards requiring government preparedness or intervention</p>
          </div>
          <div class="alert-count normal">0 ACTIVE</div>
        </div>
        <div class="no-alerts">
          <span class="no-alerts-icon">✓</span>
          No high or extreme-risk wards currently require escalation.
        </div>
      </section>
    `;
  }

  return `
    <section class="panel alert-panel panel-full">
      <div class="alert-header">
        <div class="alert-title-row">
          <div class="panel-eyebrow">EARLY WARNING SYSTEM</div>
          <h2 class="panel-title">Active Heat Alerts</h2>
          <p class="panel-subtitle">Wards requiring government preparedness or intervention</p>
        </div>
        <div class="alert-count active">${alerts.length} ACTIVE</div>
      </div>
      <div class="alert-list">
        ${alerts.map((ward) => {
          const a = ward.assessment;
          const level = Number(a.tier.level || 0);

          const severity = level >= 4 ? "critical" : "warning";
          const action = level >= 4
            ? "Immediate government intervention required"
            : "Activate heat preparedness measures";

          return `
            <div class="heat-alert ${severity}" data-alert-ward="${ward.id}">
              <div class="alert-severity">
                <span class="alert-dot"></span>
                <strong>${level >= 4 ? "CRITICAL" : "WARNING"}</strong>
              </div>
              <div class="alert-main">
                <div class="alert-ward">${ward.name}</div>
                <div class="alert-metrics">
                  <span>HTSI <strong>${a.htsi}</strong></span>
                  <span>WBGT <strong>${a.metrics.wbgt}°C</strong></span>
                  <span>RISK <strong>${a.tier.label}</strong></span>
                </div>
                <div class="alert-action">${action}</div>
              </div>
              <button class="alert-view-btn btn btn--ghost btn--sm" data-alert-view="${ward.id}">VIEW WARD →</button>
            </div>
          `;
        }).join("")}
      </div>
    </section>
  `;
}

function dashboardView() {
  const sorted = [...state.wards].sort(
    (a, b) => b.assessment.htsi - a.assessment.htsi
  );

  const averageTemp =
    state.wards.reduce((total, ward) => {
      return total + ward.assessment.metrics.temp;
    }, 0) / state.wards.length;

  return `
    ${liveWeatherPanel()}
    ${activeHeatAlerts()}

    <section class="panel panel-full">
      <div class="panel-header">
        <div class="panel-title-row">
          <span class="panel-eyebrow">EXECUTIVE DASHBOARD</span>
          <h2 class="panel-title">Delhi NCR heat command</h2>
        </div>
      </div>
      <div class="panel-body">
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">AVERAGE TEMP</div>
            <div class="kpi-value">${averageTemp.toFixed(1)}°<span class="kpi-unit">C</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">MAX WBGT</div>
            <div class="kpi-value">${Math.max(...state.wards.map((w) => w.assessment.metrics.wbgt))}°<span class="kpi-unit">C</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">WARDS</div>
            <div class="kpi-value">${state.wards.length}<span class="kpi-unit"></span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">COOLING ZONES</div>
            <div class="kpi-value">${coolingZones.length}<span class="kpi-unit"></span></div>
          </div>
        </div>

        <h3 class="panel-title" style="margin-top: var(--space-xl); font-size: var(--text-lg);">Risk ranking</h3>
        <table class="data-table">
          <thead>
            <tr><th>Ward</th><th>WBGT</th><th>HTSI</th><th>Risk</th></tr>
          </thead>
          <tbody>
            ${sorted.map((ward) => `
              <tr data-ward-row="${ward.id}" style="cursor:pointer">
                <td class="cell-name">${ward.name}</td>
                <td>${ward.assessment.metrics.wbgt}°C</td>
                <td class="cell-value">${ward.assessment.htsi}</td>
                <td>${riskBadge(ward.assessment)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function logicView() {
  const ward =
    state.wards.find((w) => w.id === state.selectedWardId) ||
    state.wards[0];

  if (!ward) {
    return `
      <section class="logic-page panel-full">
        <div class="logic-empty" style="padding: var(--space-3xl); text-align: center; color: var(--text-muted);">
          <h2>RISK LOGIC</h2>
          <p>Ward data is loading...</p>
        </div>
      </section>
    `;
  }

  const assessment = ward.assessment || {};
  const metrics = assessment.metrics || {};
  const tier = assessment.tier || {};

  const calculatedRisk = calculateHeatRisk({
    temperature: metrics.temp,
    humidity: metrics.humidity,
    windSpeed: metrics.wind ?? metrics.windSpeed ?? metrics.wind_speed ?? 0,
    solarRadiation: metrics.solar
  });

  const htsi = calculatedRisk.htsi;
  const wbgt = Number(metrics.wbgt ?? 0);

  let riskLabel = calculatedRisk.label || tier.label || "Normal";
  let riskColor = calculatedRisk.color || tier.color || "#22c55e";

  if (htsi >= 85) {
    riskLabel = "Extreme";
    riskColor = "#ff1744";
  } else if (htsi >= 65) {
    riskLabel = "High";
    riskColor = "#ff6d00";
  } else if (htsi >= 40) {
    riskLabel = "Moderate";
    riskColor = "#ffc107";
  } else {
    riskLabel = "Normal";
    riskColor = "#22c55e";
  }

  return `
    <section class="logic-page panel-full">
      <div class="logic-header">
        <div>
          <div class="logic-kicker">THERMAENGINE · DECISION ENGINE</div>
          <h1>Risk Logic</h1>
          <p>How THERMAENGINE converts environmental conditions and human exposure into ward-level heat risk.</p>
        </div>
        <div class="logic-live">
          <span class="logic-live-dot"></span> LIVE RISK ENGINE
        </div>
      </div>

      <div class="logic-current">
        <div class="logic-current-info">
          <span class="logic-label">CURRENT WARD</span>
          <h2 class="logic-current-name">${ward.name}</h2>
          <p class="logic-current-id">${ward.id}</p>
        </div>
        <div class="logic-risk-value">
          <span class="logic-risk-label">HTSI</span>
          <span class="logic-risk-score">${htsi}</span>
          <span class="logic-risk-max">/ 100</span>
        </div>
        <div class="logic-risk-badge" style="border-color:${riskColor}; color:${riskColor};">${riskLabel.toUpperCase()}</div>
      </div>

      <div class="logic-section">
        <div class="logic-section-title"><span class="logic-section-number">01</span> ENVIRONMENTAL INPUTS</div>
        <div class="logic-grid">
          <div class="logic-metric">
            <span class="logic-metric-label">🌡 TEMPERATURE</span>
            <span class="logic-metric-value">${metrics.temp ?? "--"}°C</span>
            <small class="logic-metric-note">Ambient air temperature</small>
          </div>
          <div class="logic-metric">
            <span class="logic-metric-label">💧 HUMIDITY</span>
            <span class="logic-metric-value">${metrics.humidity ?? "--"}%</span>
            <small class="logic-metric-note">Relative humidity</small>
          </div>
          <div class="logic-metric">
            <span class="logic-metric-label">💨 WIND SPEED</span>
            <span class="logic-metric-value">${metrics.wind ?? metrics.windSpeed ?? metrics.wind_speed ?? "--"}</span>
            <small class="logic-metric-note">Wind movement</small>
          </div>
          <div class="logic-metric">
            <span class="logic-metric-label">☀ SOLAR RADIATION</span>
            <span class="logic-metric-value">${metrics.solar ?? "--"} W/m²</span>
            <small class="logic-metric-note">Solar heat exposure</small>
          </div>
        </div>
      </div>

      <div class="logic-section">
        <div class="logic-section-title"><span class="logic-section-number">02</span> THERMAL STRESS METRICS</div>
        <div class="logic-grid logic-two-col">
          <div class="logic-feature">
            <div class="logic-feature-header">
              <div class="logic-feature-title-row">
                <span class="logic-feature-label">HTSI</span>
                <h3 class="logic-feature-title">Human Thermal Stress Index</h3>
              </div>
              <span class="logic-feature-value">${htsi}/100</span>
            </div>
            <p class="logic-feature-desc">Composite indicator representing the level of thermal stress experienced by people under the current environmental conditions.</p>
            <div class="logic-progress"><div class="logic-progress-fill" style="width:${Math.min(htsi, 100)}%;"></div></div>
          </div>
          <div class="logic-feature">
            <div class="logic-feature-header">
              <div class="logic-feature-title-row">
                <span class="logic-feature-label">WBGT</span>
                <h3 class="logic-feature-title">Wet Bulb Globe Temperature</h3>
              </div>
              <span class="logic-feature-value">${wbgt.toFixed(1)}°C</span>
            </div>
            <p class="logic-feature-desc">Heat-stress metric that combines temperature, humidity, radiant heat and wind conditions.</p>
          </div>
        </div>
      </div>

      <div class="logic-section">
        <div class="logic-section-title"><span class="logic-section-number">03</span> RISK DECISION PIPELINE</div>
        <div class="logic-pipeline">
          <div class="logic-step">
            <span class="logic-step-label">01</span>
            <strong class="logic-step-title">LIVE WEATHER</strong>
            <span class="logic-step-desc">Temperature · Humidity · Wind · Solar</span>
          </div>
          <div class="logic-arrow">→</div>
          <div class="logic-step">
            <span class="logic-step-label">02</span>
            <strong class="logic-step-title">THERMAL STRESS</strong>
            <span class="logic-step-desc">WBGT + environmental conditions</span>
          </div>
          <div class="logic-arrow">→</div>
          <div class="logic-step">
            <span class="logic-step-label">03</span>
            <strong class="logic-step-title">HTSI</strong>
            <span class="logic-step-desc">Ward-level thermal stress score</span>
          </div>
          <div class="logic-arrow">→</div>
          <div class="logic-step">
            <span class="logic-step-label">04</span>
            <strong class="logic-step-title">RISK LEVEL</strong>
            <span class="logic-step-desc">Normal · Moderate · High · Extreme</span>
          </div>
        </div>
      </div>

      <div class="logic-section">
        <div class="logic-section-title"><span class="logic-section-number">04</span> RISK THRESHOLDS</div>
        <div class="logic-thresholds">
          <div class="logic-threshold" style="border-left: 4px solid #22c55e;">
            <span class="logic-threshold-level">0–39</span>
            <span class="logic-threshold-range">NORMAL</span>
            <p class="logic-threshold-desc">Routine conditions</p>
          </div>
          <div class="logic-threshold" style="border-left: 4px solid #ffc107;">
            <span class="logic-threshold-level">40–64</span>
            <span class="logic-threshold-range">MODERATE</span>
            <p class="logic-threshold-desc">Increase precautions</p>
          </div>
          <div class="logic-threshold" style="border-left: 4px solid #ff6d00;">
            <span class="logic-threshold-level">65–84</span>
            <span class="logic-threshold-range">HIGH</span>
            <p class="logic-threshold-desc">Protect vulnerable groups</p>
          </div>
          <div class="logic-threshold" style="border-left: 4px solid #ff1744;">
            <span class="logic-threshold-level">85–100</span>
            <span class="logic-threshold-range">EXTREME</span>
            <p class="logic-threshold-desc">Immediate heat-safety action</p>
          </div>
        </div>
      </div>

      <div class="logic-decision">
        <div class="logic-decision-info">
          <span class="logic-decision-label">CURRENT DECISION</span>
          <h3 class="logic-decision-title">${riskLabel} Heat Risk</h3>
          <p class="logic-decision-desc">THERMAENGINE continuously evaluates the available ward conditions and assigns the corresponding heat-risk category.</p>
        </div>
        <div class="logic-decision-score" style="color:${riskColor};">
          ${htsi}
          <small>HTSI</small>
        </div>
      </div>
    </section>
  `;
}

function resourceView() {
  return `
    <section class="panel panel-full">
      <div class="panel-header">
        <div class="panel-title-row">
          <span class="panel-eyebrow">COOLING ZONES</span>
          <h2 class="panel-title">Cooling centres and heat-care locations</h2>
        </div>
      </div>
      <div class="panel-body">
        <div class="resources-grid">
          ${coolingZones.map((zone) => `
            <div class="resource-card">
              <span class="resource-type">${zone.type}</span>
              <h3 class="resource-name">${zone.name}</h3>
              <div class="resource-coords">Lat: ${zone.lat}, Lng: ${zone.lng}</div>
              <div class="resource-ward">Ward: ${zone.wardId}</div>
            </div>
          `).join("")}
        </div>
      </div>
    </section>
  `;
}

window.focusCoolingZone = (wardId) => {
  state.selectedWardId = wardId;
  state.currentView = "map";

  if (wardSelect) {
    wardSelect.value = wardId;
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

function adminLoginView() {
  return `
    <section class="admin-auth panel-full">
      <div class="admin-auth-card">
        <div class="admin-auth-icon">🔐</div>
        <div class="admin-auth-label">OFFICIAL ACCESS</div>
        <h1>Admin Authorization</h1>
        <p>Authorized personnel only. Enter your official credentials to access the THERMAENGINE Heat Command Centre.</p>
        <form class="admin-auth-form" onsubmit="event.preventDefault();">
          <label for="adminId">Official ID</label>
          <input id="adminId" type="text" placeholder="Enter official ID" autocomplete="off">
          <label for="adminPassword">Password</label>
          <input id="adminPassword" type="password" placeholder="Enter password">
          <button id="adminLoginBtn" type="button">AUTHENTICATE</button>
          <div id="adminAuthError"></div>
        </form>
        <div class="admin-auth-note">
          <span aria-hidden="true">🔒</span> Restricted Government Control Centre
        </div>
      </div>
    </section>
  `;
}

function governmentControlCentre() {
  const wards = state.wards || [];

  const criticalWards = wards.filter(
    (ward) => Number(ward.assessment?.tier?.level || 0) >= 4
  );

  const highRiskWards = wards.filter(
    (ward) => Number(ward.assessment?.tier?.level || 0) >= 3
  );

  const extremeHTSI =
    wards.length > 0
      ? Math.max(
          ...wards.map((ward) =>
            Number(ward.assessment?.htsi || 0)
          )
        )
      : 0;

  const averageHTSI =
    wards.length > 0
      ? (
          wards.reduce(
            (sum, ward) =>
              sum + Number(ward.assessment?.htsi || 0),
            0
          ) / wards.length
        ).toFixed(1)
      : "0.0";

  return `
    <div class="government-console panel-full">
      <section class="gov-header panel-full">
        <div>
          <span class="panel-eyebrow">AUTHORIZED OPERATIONS</span>
          <h1 class="panel-title">GOVERNMENT HEAT RESPONSE<span>CONTROL CENTRE</span></h1>
          <p class="gov-subtitle">Delhi NCR · Heatwave Intelligence & Response System</p>
        </div>
        <div class="gov-status-box">
          <div class="gov-status-row">
            <span class="gov-status-dot"></span> SYSTEM OPERATIONAL
          </div>
          <div class="gov-status-meta">LIVE DATA · ${new Date().toLocaleTimeString("en-IN")}</div>
        </div>
      </section>

      <section class="gov-section">
        <div class="gov-section-header">
          <div class="gov-section-title-row">
            <span class="gov-section-eyebrow">SITUATION OVERVIEW</span>
            <h2 class="gov-section-title">Current Heat Situation</h2>
          </div>
          <span class="gov-badge gov-badge-live">● LIVE</span>
        </div>
        <div class="gov-stats">
          <div class="gov-stat">
            <span class="gov-stat-label">CRITICAL WARDS</span>
            <div class="gov-stat-value">${criticalWards.length}</div>
            <small class="gov-stat-desc">Tier 4 · Extreme</small>
          </div>
          <div class="gov-stat">
            <span class="gov-stat-label">HIGH-RISK WARDS</span>
            <div class="gov-stat-value">${highRiskWards.length}</div>
            <small class="gov-stat-desc">Tier 3+</small>
          </div>
          <div class="gov-stat">
            <span class="gov-stat-label">PEAK HTSI</span>
            <div class="gov-stat-value">${extremeHTSI}</div>
            <small class="gov-stat-desc">Highest ward score</small>
          </div>
          <div class="gov-stat">
            <span class="gov-stat-label">AVERAGE HTSI</span>
            <div class="gov-stat-value">${averageHTSI}</div>
            <small class="gov-stat-desc">Across monitored wards</small>
          </div>
        </div>
      </section>

      <section class="gov-section">
        <div class="gov-section-header">
          <div class="gov-section-title-row">
            <span class="gov-section-eyebrow">AUTHORIZED ACTION</span>
            <h2 class="gov-section-title">Alert Command</h2>
          </div>
          <span class="gov-badge gov-badge-restricted">GOVERNMENT ONLY</span>
        </div>
        <div class="gov-command">
          <div class="gov-command-info">
            <div class="gov-command-icon">⚠</div>
            <div class="gov-command-text">
              <h3>Issue Geo-Targeted Heat Alert</h3>
              <p>Select a ward and prepare an official heat-risk notification for the selected area.</p>
            </div>
          </div>
          <div class="gov-command-form">
            <label>TARGET WARD<select id="govAlertWard">${wards.map((ward) => `<option value="${ward.id}">${ward.name}</option>`).join("")}</select></label>
            <label>ALERT LEVEL<select id="govAlertLevel"><option value="HIGH">HIGH</option><option value="EXTREME">EXTREME</option></select></label>
            <label>OFFICIAL MESSAGE<textarea id="govAlertMessage" rows="4">Extreme heat conditions detected. Avoid prolonged outdoor exposure and use designated cooling centres.</textarea></label>
            <button id="issueGovAlert" class="btn btn--danger gov-primary-btn">🚨 ISSUE HEAT ALERT</button>
          </div>
        </div>
      </section>

      <section class="gov-section">
        <div class="gov-section-header">
          <div class="gov-section-title-row">
            <span class="gov-section-eyebrow">FIELD OPERATIONS</span>
            <h2 class="gov-section-title">Response Monitoring</h2>
          </div>
        </div>
        <div class="gov-response">
          <div class="gov-response-card">
            <span class="gov-response-label">COOLING CENTRES</span>
            <div class="gov-response-value">${coolingZones.length}</div>
            <small class="gov-response-desc">Registered locations</small>
          </div>
          <div class="gov-response-card">
            <span class="gov-response-label">MONITORED WARDS</span>
            <div class="gov-response-value">${wards.length}</div>
            <small class="gov-response-desc">Active intelligence coverage</small>
          </div>
          <div class="gov-response-card">
            <span class="gov-response-label">RISK ENGINE</span>
            <div class="gov-response-value online-text">ONLINE</div>
            <small class="gov-response-desc">Deterministic assessment</small>
          </div>
          <div class="gov-response-card">
            <span class="gov-response-label">WEATHER FEED</span>
            <div class="gov-response-value ${state.weather ? "online-text" : ""}">${state.weather ? "ONLINE" : "OFFLINE"}</div>
            <small class="gov-response-desc">${state.weather ? "Live data available" : "Data unavailable"}</small>
          </div>
        </div>
      </section>

      <section class="gov-section">
        <div class="gov-section-header">
          <div class="gov-section-title-row">
            <span class="gov-section-eyebrow">PRIORITY QUEUE</span>
            <h2 class="gov-section-title">Wards Requiring Attention</h2>
          </div>
        </div>
        <div class="gov-priority-list">
          ${
            highRiskWards
              .sort(
                (a, b) =>
                  Number(b.assessment.htsi) -
                  Number(a.assessment.htsi)
              )
              .slice(0, 6)
              .map((ward) => `
                <div class="gov-priority-row">
                  <div class="priority-bar" style="background:${ward.assessment.tier.color || '#ef4444'}"></div>
                  <div class="priority-info">
                    <div class="priority-name">${ward.name}</div>
                    <div class="priority-meta">HTSI ${ward.assessment.htsi} · ${ward.assessment.tier.label}</div>
                  </div>
                  <button class="btn btn--ghost btn--sm priority-btn gov-view-ward" data-gov-ward="${ward.id}">VIEW WARD</button>
                </div>
              `)
              .join("")
          }
          ${
            highRiskWards.length === 0
              ? `<div class="gov-empty">✓ No high-risk wards currently detected.</div>`
              : ""
          }
        </div>
      </section>

      <footer class="gov-footer">
        <span>THERMAENGINE · NCR HEAT COMMAND</span>
        <button id="adminLogoutBtn" class="gov-logout">SIGN OUT</button>
      </footer>
    </div>
  `;
}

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
      wardSelect.value = ward.id;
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

  if (state.userLocation) {
    const closestWard = nearestWard(
      state.userLocation.lat,
      state.userLocation.lng
    );
    const closestZone = nearestCoolingZone(
      state.userLocation.lat,
      state.userLocation.lng
    );
  }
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

function locateUser() {
  if (!navigator.geolocation) {
    showGpsStatus("GPS is not supported by this browser.", "error");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    handleUserLocation,
    handleLocationError,
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 30000
    }
  );
}

function handleUserLocation(position) {
  const lat = position.coords.latitude;
  const lng = position.coords.longitude;

  state.userLocation = {
    lat,
    lng,
    accuracy: position.coords.accuracy,
    timestamp: Date.now()
  };

  const closestWard = nearestWard(lat, lng);
  const closestZone = nearestCoolingZone(lat, lng);

  if (!closestWard) return;

  state.selectedWardId = closestWard.id;

  const wardSelectElement = document.querySelector("#wardSelect");
  if (wardSelectElement) {
    wardSelectElement.value = closestWard.id;
  }

  if (state.leafletMap && window.L) {
    if (state.userMarker) {
      state.leafletMap.removeLayer(state.userMarker);
    }
    state.userMarker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#42d9ff",
      fillColor: "#42d9ff",
      fillOpacity: 0.9,
      weight: 3
    })
      .addTo(state.leafletMap)
      .bindPopup(`
        <b>📍 YOUR LOCATION</b><br>
        ${closestWard.name}<br>
        GPS accuracy: ±${Math.round(position.coords.accuracy)} m
      `);
    state.leafletMap.setView([lat, lng], 13);
  }

  checkNearbyHeatRisk(lat, lng, closestWard, closestZone);

  state.selectedWardId = closestWard.id;
  if (wardSelect) {
    wardSelect.value = closestWard.id;
  }
  if (state.currentView === "map") {
    render();
  }
}

function checkNearbyHeatRisk(lat, lng, ward, zone) {
  if (!ward || !ward.assessment) return;

  const distance = distanceInKm(lat, lng, ward.lat, ward.lng);
  const riskLevel = Number(ward.assessment.tier?.level || 0);
  const VERY_CLOSE_KM = 1.5;
  const isHighRisk = riskLevel >= 3;
  const isVeryClose = distance <= VERY_CLOSE_KM;

  if (!isHighRisk || !isVeryClose) return;

  if (state.lastRiskAlertWard === ward.id) return;
  state.lastRiskAlertWard = ward.id;

  const message = `${ward.name} is ${distance.toFixed(1)} km away. ${ward.assessment.tier.label} heat risk detected.`;
  showNearbyHeatAlert(ward, distance, message);
}

function showNearbyHeatAlert(ward, distance, message) {
  const toast = document.querySelector("#toast");
  if (toast) {
    toast.innerHTML = `
      <div class="gps-risk-alert">
        <div class="gps-risk-title">🚨 HEAT RISK ALERT</div>
        <div class="gps-risk-ward">${ward.name}</div>
        <div class="gps-risk-meta">${ward.assessment.tier.label} · ${distance.toFixed(1)} km from you</div>
        <div class="gps-risk-action">Move toward a cooling centre and avoid prolonged outdoor exposure.</div>
      </div>
    `;
    toast.classList.add("show");
    setTimeout(() => { toast.classList.remove("show"); }, 10000);
  }

  if ("Notification" in window) {
    if (Notification.permission === "granted") {
      new Notification("ThermaEngine · Nearby Heat Risk", { body: message, icon: "/favicon.ico" });
    } else if (Notification.permission === "default") {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          new Notification("ThermaEngine · Nearby Heat Risk", { body: message });
        }
      }).catch(() => {});
    }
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
        adminAuthorized = false;
        adminToken = null;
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
      if (wardSelect) wardSelect.value = wardId;
      render();
    });
  });

  document.querySelectorAll("[data-ward-row]").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedWardId = row.dataset.wardRow;
      state.currentView = "map";
      if (wardSelect) wardSelect.value = state.selectedWardId;
      render();
    });
  });

  const locateButton = document.querySelector("#locateMe");
  if (locateButton) {
    locateButton.addEventListener("click", locateUser);
  }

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
          adminAuthorized = true;
          adminToken = data.token;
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
    if (view === "admin" && !adminAuthorized) {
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
    case "admin": return adminAuthorized ? governmentControlCentre() : adminLoginView();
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
    stopAutomaticGPS();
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
      simulateBtn.disabled = false;
      simulateBtn.textContent = "🔥";
    });
    simulateBtn.dataset.bound = "true";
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

async function loadLiveWeather() {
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

async function simulateHeatwaveTimeline() {
  const now = new Date();
  const currentHour = now.getHours();
  state.heatwaveSimulation = true;
  for (let hour = 0; hour <= currentHour; hour++) {
    state.hour = hour;
    const hs = getHourSlider();
    const tl = getTimeLabel();
    if (hs) hs.value = hour;
    if (tl) tl.textContent = `${String(hour).padStart(2, "0")}:00 IST · 🔥 HEATWAVE SIMULATION`;
    const response = await fetch(`/api/wards?hour=${hour}`);
    state.wards = await response.json();
    const ws = getWardSelect();
    if (ws) {
      ws.innerHTML = state.wards.map((ward) => `<option value="${ward.id}">${ward.name}</option>`).join("");
      ws.value = state.selectedWardId;
    }
    render();
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
  showToast("🔥 HEATWAVE SIMULATION COMPLETE");
}

async function loadWards() {
  const response = await fetch(`/api/wards?hour=${state.hour}`);
  state.wards = await response.json();
  const ws = getWardSelect();
  if (ws) {
    ws.innerHTML = state.wards.map((ward) => `<option value="${ward.id}">${ward.name}</option>`).join("");
    ws.value = state.selectedWardId;
  }
  window.render && window.render();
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

function stopAutomaticGPS() {
  if (state.gpsWatchId !== null) {
    navigator.geolocation.clearWatch(state.gpsWatchId);
    state.gpsWatchId = null;
  }
  if (state.gpsRetryTimer) { clearTimeout(state.gpsRetryTimer); state.gpsRetryTimer = null; }
}

function startAutomaticGPS() {
  if (!navigator.geolocation) return;
  state.gpsWatchId = navigator.geolocation.watchPosition(handleUserLocation, handleLocationError, { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 });
}

function handleLocationError(error) {
  console.log("GPS status:", error.code, error.message);
  if (error.code === 1) {
    showGpsStatus("Location permission denied. You can enable it later.", "warning");
  }
  if (error.code === 2 || error.code === 3) {
    if (!state.gpsRetryTimer) {
      state.gpsRetryTimer = setTimeout(() => { state.gpsRetryTimer = null; locateUser(); }, 10000);
    }
  }
}

function showGpsStatus(message, type = "info") {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  const colors = { info: "rgba(66, 217, 255, 0.45)", success: "rgba(0, 255, 150, 0.55)", warning: "rgba(255, 180, 0, 0.55)", error: "rgba(255, 70, 70, 0.55)" };
  const dots = { info: "#00d9ff", success: "#00ff96", warning: "#ffb400", error: "#ff4646" };
  toast.innerHTML = `<div class="toast-message ${type}" style="border-color: ${colors[type]}"><span class="toast-dot" style="background: ${dots[type]}"></span>${message}</div>`;
  toast.classList.add("show");
  setTimeout(() => { toast.classList.remove("show"); }, 5000);
}

state._weatherPollTimer = setInterval(async () => {
  await loadLiveWeather();
  if (state.currentView === "dashboard" && !state._gpsStarted) {
    state._gpsStarted = true;
    startAutomaticGPS();
  } else if (state.currentView !== "dashboard") {
    stopAutomaticGPS();
  }
}, 60 * 1000);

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