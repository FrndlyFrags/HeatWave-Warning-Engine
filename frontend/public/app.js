
console.log("🔥 THERMADElHI APP.JS LOADED 🔥");
const state = {
  wards: [],
  selectedWardId: "DEL-MCD-064",
  hour: 14,
  currentView: "map",
heatwaveSimulation: false,
  leafletMap: null,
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
};
// ===============================
// 🔐 ADMIN AUTHORIZATION
// Credentials moved to server; client stores auth token only
// ===============================

let adminAuthorized = false;
let adminToken = null;
let _adminLogoutBound = false; // ensures one-time binding regardless of view switches

const coolingZones = [
  {
    name: "Wazirpur Community Cooling Hall",
    type: "Cooling Centre",
    lat: 28.705,
    lng: 77.17,
    wardId: "DEL-MCD-064"
  },
  {
    name: "Chanakyapuri Civic Centre",
    type: "Cooling Centre",
    lat: 28.592,
    lng: 77.19,
    wardId: "DEL-NDMC-012"
  },
  {
    name: "Govindpuri Relief Hall",
    type: "Cooling Centre",
    lat: 28.537,
    lng: 77.258,
    wardId: "DEL-MCD-130"
  },
  {
    name: "ESIC Okhla Heat Casualty Ward",
    type: "Hospital",
    lat: 28.535,
    lng: 77.274,
    wardId: "DEL-MCD-142"
  },
  {
    name: "Dwarka Community Cooling Centre",
    type: "Cooling Centre",
    lat: 28.572,
    lng: 77.052,
    wardId: "DEL-MCD-104"
  }
];

const app = document.querySelector("#app");
const wardSelect = document.querySelector("#wardSelect");
const hourSlider = document.querySelector("#hour");
const timeLabel = document.querySelector("#timeLabel");

function selectedWard() {
  return state.wards.find((ward) => ward.id === state.selectedWardId);
}

function riskBadge(assessment) {
  return `
    <span class="tier" style="color:${assessment.tier.color}">
      TIER ${assessment.tier.level} · ${assessment.tier.label}
    </span>
  `;
}

function distanceInKm(lat1, lng1, lat2, lng2) {
  const earthRadius = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearestCoolingZone(lat, lng) {
  return [...coolingZones]
    .map((zone) => ({
      ...zone,
      distance: distanceInKm(lat, lng, zone.lat, zone.lng)
    }))
    .sort((a, b) => a.distance - b.distance)[0];
}

function nearestWard(lat, lng) {
  return [...state.wards]
    .map((ward) => ({
      ...ward,
      distance: distanceInKm(lat, lng, ward.lat, ward.lng)
    }))
    .sort((a, b) => a.distance - b.distance)[0];
}

function wardDossier(ward) {
  if (!ward || !ward.assessment) {
    return `
      <div class="panel">
        <div class="muted">Select a ward to view its dossier.</div>
      </div>
    `;
  }

  const a = ward.assessment;
  const m = a.metrics || {};
  const scores = a.scores || {};
  const tier = a.tier || {};

  const recommendations = [];

const thermalScore = Number(scores.thermal ?? 0);
const exposureScore = Number(scores.exposure ?? 0);
const vulnerabilityScore = Number(scores.vulnerability ?? 0);

const outdoorWorkers = Number(ward.outdoor_worker_pct ?? 0);
const elderly = Number(ward.elderly_pct ?? 0);
const canopy = Number(ward.canopy_pct ?? 100);
const tinRoof = Number(ward.tin_roof_pct ?? 0);
const density = Number(ward.density_km2 ?? 0);

// 1. Overall emergency response
if (tier.level >= 4) {
  recommendations.push({
    priority: "CRITICAL",
    title: "Activate ward-level heat emergency response",
    action: "Increase field monitoring and coordinate MCD departments for immediate intervention."
  });

  recommendations.push({
    priority: "CRITICAL",
    title: "Activate cooling infrastructure",
    action: "Open or expand cooling centres and ensure adequate drinking-water availability."
  });

  recommendations.push({
    priority: "HIGH",
    title: "Prepare nearby health facilities",
    action: "Coordinate with hospitals and emergency services for heat-related casualty preparedness."
  });
} else if (tier.level === 3) {
  recommendations.push({
    priority: "HIGH",
    title: "Activate heat preparedness measures",
    action: "Increase ward-level monitoring and prepare cooling and water resources."
  });
} else if (tier.level === 2) {
  recommendations.push({
    priority: "MEDIUM",
    title: "Maintain preventive preparedness",
    action: "Keep cooling, water and field-response resources ready."
  });
}

// 2. Outdoor-worker intervention
if (outdoorWorkers >= 50 || exposureScore >= 60) {
  recommendations.push({
    priority: "HIGH",
    title: "Protect outdoor workers",
    action: "Reschedule or restrict high-exposure outdoor municipal work during peak thermal-stress hours and ensure water/rest access."
  });
}

// 3. Elderly population intervention
if (elderly >= 12 || vulnerabilityScore >= 60) {
  recommendations.push({
    priority: "HIGH",
    title: "Prioritize vulnerable residents",
    action: "Coordinate targeted outreach and welfare checks for elderly and other heat-sensitive populations."
  });
}

// 4. Low canopy intervention
if (canopy < 10) {
  recommendations.push({
    priority: "MEDIUM",
    title: "Prioritize shade and cooling interventions",
    action: "Identify high-exposure public areas for temporary shade, cooling points and longer-term urban greening."
  });
}

// 5. Tin-roof intervention
if (tinRoof >= 40) {
  recommendations.push({
    priority: "HIGH",
    title: "Target heat-exposed settlements",
    action: "Prioritize water, cooling and public-health outreach in areas with high heat-retaining roof exposure."
  });
}

// 6. High-density intervention
if (density >= 30000) {
  recommendations.push({
    priority: "HIGH",
    title: "Prioritize high-density zones",
    action: "Increase drinking-water points, cooling capacity and field monitoring where population exposure is concentrated."
  });
}

// 7. Strong thermal stress
if (thermalScore >= 60) {
  recommendations.push({
    priority: "HIGH",
    title: "Increase thermal-stress monitoring",
    action: "Increase frequency of field observations and monitor conditions during the highest-risk hours."
  });
}

// Fallback
if (recommendations.length === 0) {
  recommendations.push({
    priority: "LOW",
    title: "Continue routine monitoring",
    action: "Maintain normal ward-level heat surveillance and keep response resources available."
  });
}

  if (tier.level >= 4) {
    recommendations.push(
      "Activate ward-level heat emergency response and increase field monitoring."
    );
    recommendations.push(
      "Open or expand cooling centres and ensure adequate water availability."
    );
    recommendations.push(
      "Coordinate with nearby hospitals for heat-casualty preparedness."
    );
    recommendations.push(
      "Reschedule or restrict high-exposure outdoor municipal work during peak heat."
    );
  } else if (tier.level === 3) {
    recommendations.push(
      "Activate ward-level heat preparedness measures."
    );
    recommendations.push(
      "Increase drinking-water availability and cooling-centre readiness."
    );
    recommendations.push(
      "Issue heat-risk advisories for outdoor workers and vulnerable populations."
    );
  } else if (tier.level === 2) {
    recommendations.push(
      "Maintain enhanced monitoring of thermal conditions."
    );
    recommendations.push(
      "Ensure cooling and drinking-water resources remain ready."
    );
    recommendations.push(
      "Prepare preventive measures for vulnerable and high-exposure populations."
    );
  } else {
    recommendations.push(
      "Continue routine monitoring of ward-level heat conditions."
    );
    recommendations.push(
      "Maintain readiness of water and cooling resources."
    );
  }

  const riskDrivers = [];

  if ((scores.thermal ?? 0) >= 60) {
    riskDrivers.push("High thermal stress");
  }

  if ((scores.exposure ?? 0) >= 60) {
    riskDrivers.push("High population/exposure pressure");
  }

  if ((scores.vulnerability ?? 0) >= 60) {
    riskDrivers.push("High vulnerability");
  }

  if ((ward.outdoor_worker_pct ?? 0) >= 50) {
    riskDrivers.push(
      `${ward.outdoor_worker_pct}% outdoor-worker exposure`
    );
  }

  if ((ward.canopy_pct ?? 100) < 10) {
    riskDrivers.push("Low vegetation/canopy cover");
  }

  if (riskDrivers.length === 0) {
    riskDrivers.push("No dominant risk driver above the intervention threshold.");
  }

  return `
    <div class="panel ward-dossier">

      <div class="section-heading">
        <div>
          <div class="eyebrow">WARD INTELLIGENCE</div>
          <h2>${ward.name}</h2>
          <div class="muted">${ward.id}</div>
        </div>

        <div>
          ${riskBadge(a)}
        </div>
      </div>

      <div class="metric-grid">

        <div class="metric-card">
          <span>HTSI</span>
          <strong>${Number(m.htsi ?? a.htsi ?? 0).toFixed(1)}</strong>
        </div>

        <div class="metric-card">
          <span>WBGT</span>
          <strong>${Number(m.wbgt ?? 0).toFixed(1)}°C</strong>
        </div>

        <div class="metric-card">
          <span>HEAT INDEX</span>
          <strong>${Number(m.heatIndex ?? 0).toFixed(1)}°C</strong>
        </div>

        <div class="metric-card">
          <span>UTCI</span>
          <strong>${Number(m.utci ?? 0).toFixed(1)}°C</strong>
        </div>

      </div>

      <div class="dossier-section">

        <div class="eyebrow">ENVIRONMENTAL CONDITIONS</div>

        <div class="data-row">
          <span>Temperature</span>
          <strong>${Number(m.temp ?? ward.base_temp ?? 0).toFixed(1)}°C</strong>
        </div>

        <div class="data-row">
          <span>Humidity</span>
          <strong>${Number(m.humidity ?? ward.humidity ?? 0).toFixed(0)}%</strong>
        </div>

        <div class="data-row">
          <span>Wind Speed</span>
          <strong>${Number(ward.wind_ms ?? 0).toFixed(1)} m/s</strong>
        </div>

        <div class="data-row">
          <span>Solar Radiation</span>
          <strong>${Number(ward.solar_wm2 ?? 0).toFixed(0)} W/m²</strong>
        </div>

      </div>

      <div class="dossier-section">

        <div class="eyebrow">WARD VULNERABILITY & EXPOSURE</div>

        <div class="data-row">
          <span>Population</span>
          <strong>${Number(ward.population ?? 0).toLocaleString()}</strong>
        </div>

        <div class="data-row">
          <span>Population Density</span>
          <strong>${Number(ward.density_km2 ?? 0).toLocaleString()}/km²</strong>
        </div>

        <div class="data-row">
          <span>Elderly Population</span>
          <strong>${Number(ward.elderly_pct ?? 0).toFixed(1)}%</strong>
        </div>

        <div class="data-row">
          <span>Outdoor Workers</span>
          <strong>${Number(ward.outdoor_worker_pct ?? 0).toFixed(1)}%</strong>
        </div>

        <div class="data-row">
          <span>Canopy Cover</span>
          <strong>${Number(ward.canopy_pct ?? 0).toFixed(1)}%</strong>
        </div>

        <div class="data-row">
          <span>Tin-roof Exposure</span>
          <strong>${Number(ward.tin_roof_pct ?? 0).toFixed(1)}%</strong>
        </div>

      </div>

      <div class="dossier-section">

        <div class="eyebrow">WHY THIS WARD IS AT RISK?</div>

        <div class="risk-driver-list">
          ${riskDrivers.map(driver => `
            <div class="risk-driver">
              <span>●</span>
              <span>${driver}</span>
            </div>
          `).join("")}
        </div>

      </div>

      <div class="dossier-section">

        <div class="eyebrow">RISK COMPONENTS</div>

        <div class="score-row">
          <span>Thermal Stress</span>
          <strong>${Number(scores.thermal ?? 0).toFixed(1)}</strong>
        </div>

        <div class="score-row">
          <span>Exposure</span>
          <strong>${Number(scores.exposure ?? 0).toFixed(1)}</strong>
        </div>

        <div class="score-row">
          <span>Vulnerability</span>
          <strong>${Number(scores.vulnerability ?? 0).toFixed(1)}</strong>
        </div>

      </div>

      <div class="dossier-section government-actions">

        <div class="eyebrow">MCD / GOVERNMENT ACTION RECOMMENDATIONS</div>

        <div class="action-list">

          ${recommendations.map((item, index) => `
  <div class="action-item">

    <div class="action-number">
      ${index + 1}
    </div>

    <div class="action-content">

      <div class="action-priority">
        ${item.priority}
      </div>

      <strong>
        ${item.title}
      </strong>

      <div class="muted">
        ${item.action}
      </div>

    </div>

  </div>
`).join("")}

        </div>

      </div>

      <div class="dossier-actions">

        <button class="primary-btn" id="broadcastWardAlert">
          BROADCAST WARD ALERT
        </button>

        <button class="secondary-btn" id="downloadWardDossier">
          DOWNLOAD DOSSIER
        </button>

      </div>

    </div>
  `;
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
  return `
    <div class="map-page">

      <!-- =========================
           MAP
           ========================= -->

      <section class="panel map-panel">
          <div>
            <div class="eyebrow">
              LIVE OPENSTREETMAP · DELHI NCR
            </div>

            <h2>
              Heat Risk Intelligence Map
            </h2>

            <div class="map-subtitle">
              Ward-level thermal stress, population exposure and cooling infrastructure
            </div>
          </div>

         <div class="map-switch">
  <button
    id="map2dBtn"
    class="map-switch-btn active"
    type="button"
  >
    2D MAP
  </button>

  <button
    id="toggle3d"
    class="map-switch-btn"
    type="button"
  >
    3D MAP
  </button>
</div>

        </div>


        <div class="real-map-wrapper">
        <div class="map-live-clock">
  <div class="map-clock-status">
    <span class="map-clock-dot"></span>
    LIVE TIME
  </div>

  <div id="mapLiveDate">-- --- ----</div>

  <div id="mapLiveTime">--:--:--</div>

  <div class="map-clock-zone">
    DELHI · IST (UTC+5:30)
  </div>
</div>
          <div
            id="realMap"
            class="map"
          ></div>

          <div class="map-status">
            <span class="map-live-dot"></span>
            LIVE WARD RISK
          </div>

          <div class="map-legend">

            <div class="legend-heading">
              HEAT RISK
            </div>

            <div class="legend-row">
              <span class="legend-dot normal"></span>
              Normal
            </div>

            <div class="legend-row">
              <span class="legend-dot moderate"></span>
              Moderate
            </div>

            <div class="legend-row">
              <span class="legend-dot high"></span>
              High
            </div>

            <div class="legend-row">
              <span class="legend-dot extreme"></span>
              Extreme
            </div>

          </div>

        </div>

        <div class="map-caption">
          © OpenStreetMap contributors · Ward circles show calculated heat risk ·
          ❄ markers indicate cooling centres and hospitals
        </div>

      </section>


      <!-- =========================
           WARD INFORMATION BELOW MAP
           ========================= -->

      <section class="ward-information-section">

        ${wardDossier(selectedWard())}

      </section>

    </div>
  `;
}
function liveWeatherPanel() {
  if (state.weatherLoading) {
    return `
      <section class="panel">
        <p class="eyebrow">LIVE WEATHER · DELHI</p>
        <h2>Loading live weather...</h2>
      </section>
    `;
  }

  if (state.weatherError || !state.weather) {
    return `
      <section class="panel">
        <p class="eyebrow">LIVE WEATHER · DELHI</p>
        <h2>Weather unavailable</h2>
        <p>Unable to retrieve live weather data.</p>
      </section>
    `;
  }

  const weather = state.weather.current;

  return `
    <section class="panel live-weather">
      <p class="eyebrow">LIVE WEATHER · DELHI</p>
      <h2>Current environmental conditions</h2>

      <div class="kpis">

        <div class="kpi">
          <label>TEMPERATURE</label>
          <b>${weather.temperature ?? "--"}°</b>C
        </div>

        <div class="kpi">
          <label>HUMIDITY</label>
          <b>${weather.humidity ?? "--"}%</b>
        </div>

        <div class="kpi">
          <label>WIND SPEED</label>
          <b>${weather.windSpeed ?? "--"}</b> km/h
        </div>

        <div class="kpi">
          <label>SOLAR RADIATION</label>
          <b>${weather.solarRadiation ?? "--"}</b> W/m²
        </div>

      </div>

      <p class="weather-meta">
        Source: ${state.weather.source}
        · Updated: ${weather.timestamp || "Unknown"} IST
      </p>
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
      <section class="panel alert-panel">
        <div class="alert-panel-header">
          <div>
            <div class="eyebrow">HEATWAVE MONITORING</div>
            <h2>Active Heat Alerts</h2>
          </div>

          <div class="alert-count normal">
            0 ACTIVE
          </div>
        </div>

        <div class="no-alerts">
          <span>✓</span>
          No high or extreme-risk wards currently require escalation.
        </div>
      </section>
    `;
  }

  return `
    <section class="panel alert-panel">

      <div class="alert-panel-header">

        <div>
          <div class="eyebrow">EARLY WARNING SYSTEM</div>
          <h2>Active Heat Alerts</h2>
          <p class="muted">
            Wards requiring government preparedness or intervention
          </p>
        </div>

        <div class="alert-count">
          ${alerts.length} ACTIVE
        </div>

      </div>


      <div class="alert-list">

        ${alerts.map((ward) => {

          const a = ward.assessment;
          const level = Number(a.tier.level || 0);

          const severity =
            level >= 4
              ? "critical"
              : "warning";

          const action =
            level >= 4
              ? "Immediate government intervention required"
              : "Activate heat preparedness measures";

          return `
            <div
              class="heat-alert ${severity}"
              data-alert-ward="${ward.id}"
            >

              <div class="alert-severity">
                <span class="alert-dot"></span>

                <strong>
                  ${level >= 4 ? "CRITICAL" : "WARNING"}
                </strong>
              </div>


              <div class="alert-main">

                <div class="alert-ward-name">
                  ${ward.name}
                </div>

                <div class="alert-metrics">

                  <span>
                    HTSI
                    <b>${a.htsi}</b>
                  </span>

                  <span>
                    WBGT
                    <b>${a.metrics.wbgt}°C</b>
                  </span>

                  <span>
                    RISK
                    <b>${a.tier.label}</b>
                  </span>

                </div>

                <div class="alert-action">
                  ${action}
                </div>

              </div>


              <button
                class="alert-view-btn"
                data-alert-view="${ward.id}"
              >
                VIEW WARD →
              </button>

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

    <section class="panel">
      <p class="eyebrow">EXECUTIVE DASHBOARD</p>
      <h2>Delhi NCR heat command</h2>

      <div class="kpis">
        <div class="kpi"><label>AVERAGE TEMP</label><b>${averageTemp.toFixed(1)}°</b>C</div>
        <div class="kpi"><label>MAX WBGT</label><b>${Math.max(...state.wards.map((w) => w.assessment.metrics.wbgt))}°</b>C</div>
        <div class="kpi"><label>WARDS</label><b>${state.wards.length}</b></div>
        <div class="kpi"><label>COOLING ZONES</label><b>${coolingZones.length}</b></div>
      </div>

      <h3 style="margin-top:20px">Risk ranking</h3>
      <table class="grid-table">
        <thead>
          <tr><th>Ward</th><th>WBGT</th><th>HTSI</th><th>Risk</th></tr>
        </thead>
        <tbody>
          ${sorted.map((ward) => `
            <tr data-ward-row="${ward.id}" style="cursor:pointer">
              <td>${ward.name}</td>
              <td>${ward.assessment.metrics.wbgt}°C</td>
              <td class="metric">${ward.assessment.htsi}</td>
              <td>${riskBadge(ward.assessment)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </section>
  `;
}
function calculateHeatRisk({
  temperature = 0,
  humidity = 0,
  windSpeed = 0,
  solarRadiation = 0
} = {}) {

  temperature = Number(temperature) || 0;
  humidity = Number(humidity) || 0;
  windSpeed = Number(windSpeed) || 0;
  solarRadiation = Number(solarRadiation) || 0;

  /*
   * THERMAENGINE PROTOTYPE RISK MODEL
   *
   * Environmental conditions are normalized into
   * a 0–100 Human Thermal Stress Index.
   */

  // Temperature contribution
  const temperatureScore =
    Math.min(100, Math.max(0, (temperature - 25) * 5));

  // Humidity contribution
  const humidityScore =
    Math.min(100, Math.max(0, humidity));

  // Wind reduces perceived heat stress
  const windRelief =
    Math.min(20, windSpeed * 2);

  // Solar radiation contribution
  const solarScore =
    Math.min(100, solarRadiation / 10);

  /*
   * Composite HTSI
   *
   * Temperature = 40%
   * Humidity    = 30%
   * Solar       = 20%
   * Wind relief = 10%
   */

  let htsi =
    (temperatureScore * 0.40) +
    (humidityScore * 0.30) +
    (solarScore * 0.20) -
    (windRelief * 0.10);

  htsi = Math.round(
    Math.min(100, Math.max(0, htsi))
  );


  let label;
  let color;

  if (htsi >= 85) {
    label = "Extreme";
    color = "#ff1744";
  } else if (htsi >= 65) {
    label = "High";
    color = "#ff6d00";
  } else if (htsi >= 40) {
    label = "Moderate";
    color = "#ffc107";
  } else {
    label = "Normal";
    color = "#22c55e";
  }


  return {
    htsi,
    label,
    color,

    components: {
      temperature: Math.round(temperatureScore),
      humidity: Math.round(humidityScore),
      solar: Math.round(solarScore),
      windRelief: Math.round(windRelief)
    }
  };
}
function logicView() {
  const ward =
    state.wards.find((w) => w.id === state.selectedWardId) ||
    state.wards[0];

  if (!ward) {
    return `
      <section class="logic-page">
        <div class="logic-empty">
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

  // Keep displayed risk classification consistent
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
    <section class="logic-page">

      <div class="logic-header">
        <div>
          <div class="logic-kicker">THERMAENGINE · DECISION ENGINE</div>
          <h1>Risk Logic</h1>
          <p>
            How THERMAENGINE converts environmental conditions and human exposure
            into ward-level heat risk.
          </p>
        </div>

        <div class="logic-live">
          <span></span>
          LIVE RISK ENGINE
        </div>
      </div>


      <!-- CURRENT WARD -->
      <div class="logic-current-card">

        <div>
          <span class="logic-label">CURRENT WARD</span>
          <h2>${ward.name}</h2>
          <p>${ward.id}</p>
        </div>

        <div class="logic-risk-value">
          <span>HTSI</span>
          <strong>${htsi}</strong>
          <small>/ 100</small>
        </div>

        <div
          class="logic-risk-badge"
          style="border-color:${riskColor}; color:${riskColor};"
        >
          ${riskLabel.toUpperCase()}
        </div>

      </div>


      <!-- INPUTS -->
      <div class="logic-section-title">
        <span>01</span>
        ENVIRONMENTAL INPUTS
      </div>

      <div class="logic-grid">

        <div class="logic-metric-card">
          <span>🌡 TEMPERATURE</span>
          <strong>${metrics.temp ?? "--"}°C</strong>
          <small>Ambient air temperature</small>
        </div>

        <div class="logic-metric-card">
          <span>💧 HUMIDITY</span>
          <strong>${metrics.humidity ?? "--"}%</strong>
          <small>Relative humidity</small>
        </div>

        <div class="logic-metric-card">
          <span>💨 WIND SPEED</span>
          <strong>${metrics.wind ?? metrics.windSpeed ?? metrics.wind_speed ?? "--"}</strong>
          <small>Wind movement</small>
        </div>

        <div class="logic-metric-card">
          <span>☀ SOLAR RADIATION</span>
          <strong>${metrics.solar ?? "--"} W/m²</strong>
          <small>Solar heat exposure</small>
        </div>

      </div>


      <!-- DERIVED METRICS -->
      <div class="logic-section-title">
        <span>02</span>
        THERMAL STRESS METRICS
      </div>

      <div class="logic-grid logic-two">

        <div class="logic-feature-card">

          <div class="logic-feature-top">
            <div>
              <span class="logic-label">HTSI</span>
              <h3>Human Thermal Stress Index</h3>
            </div>

            <strong>${htsi}/100</strong>
          </div>

          <div class="logic-progress">
            <div
              style="width:${Math.min(htsi, 100)}%;"
            ></div>
          </div>

          <p>
            Composite indicator representing the level of thermal stress
            experienced by people under the current environmental conditions.
          </p>

        </div>


        <div class="logic-feature-card">

          <div class="logic-feature-top">
            <div>
              <span class="logic-label">WBGT</span>
              <h3>Wet Bulb Globe Temperature</h3>
            </div>

            <strong>${wbgt.toFixed(1)}°C</strong>
          </div>

          <p>
            Heat-stress metric that combines temperature, humidity,
            radiant heat and wind conditions.
          </p>

        </div>

      </div>


      <!-- PIPELINE -->
      <div class="logic-section-title">
        <span>03</span>
        RISK DECISION PIPELINE
      </div>

      <div class="logic-pipeline">

        <div class="logic-step">
          <b>01</b>
          <strong>LIVE WEATHER</strong>
          <span>Temperature · Humidity · Wind · Solar</span>
        </div>

        <div class="logic-arrow">→</div>

        <div class="logic-step">
          <b>02</b>
          <strong>THERMAL STRESS</strong>
          <span>WBGT + environmental conditions</span>
        </div>

        <div class="logic-arrow">→</div>

        <div class="logic-step">
          <b>03</b>
          <strong>HTSI</strong>
          <span>Ward-level thermal stress score</span>
        </div>

        <div class="logic-arrow">→</div>

        <div class="logic-step">
          <b>04</b>
          <strong>RISK LEVEL</strong>
          <span>Normal · Moderate · High · Extreme</span>
        </div>

      </div>


      <!-- THRESHOLDS -->
      <div class="logic-section-title">
        <span>04</span>
        RISK THRESHOLDS
      </div>

      <div class="logic-thresholds">

        <div>
          <strong>0–39</strong>
          <span>Normal</span>
          <small>Routine conditions</small>
        </div>

        <div>
          <strong>40–64</strong>
          <span>Moderate</span>
          <small>Increase precautions</small>
        </div>

        <div>
          <strong>65–84</strong>
          <span>High</span>
          <small>Protect vulnerable groups</small>
        </div>

        <div>
          <strong>85–100</strong>
          <span>Extreme</span>
          <small>Immediate heat-safety action</small>
        </div>

      </div>


      <!-- DECISION -->
      <div class="logic-decision">

        <div>
          <span class="logic-label">CURRENT DECISION</span>
          <h3>${riskLabel} Heat Risk</h3>
          <p>
            THERMAENGINE continuously evaluates the available ward conditions
            and assigns the corresponding heat-risk category.
          </p>
        </div>

        <div
          class="logic-decision-score"
          style="color:${riskColor};"
        >
          ${htsi}
          <small>HTSI</small>
        </div>

      </div>

    </section>
  `;
}

function resourceView() {
  return `
    <section class="panel">
      <p class="eyebrow">COOLING ZONES</p>
      <h2>Cooling centres and heat-care locations</h2>

      ${coolingZones.map((zone) => `
        <div class="rule">
          <b>${zone.type}</b><br>
          ${zone.name}<br>
          <small>Latitude: ${zone.lat}, Longitude: ${zone.lng}</small>
        </div>
      `).join("")}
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
    <section class="admin-auth-page">

      <div class="admin-auth-card">

        <div class="admin-auth-icon">🔐</div>

        <div class="admin-auth-label">
          OFFICIAL ACCESS
        </div>

        <h1>Admin Authorization</h1>

        <p>
          Authorized personnel only. Enter your official credentials
          to access the THERMAENGINE Heat Command Centre.
        </p>

        <div class="admin-auth-form">

          <label for="adminId">
            Official ID
          </label>

          <input
            id="adminId"
            type="text"
            placeholder="Enter official ID"
            autocomplete="off"
          >

          <label for="adminPassword">
            Password
          </label>

          <input
            id="adminPassword"
            type="password"
            placeholder="Enter password"
          >

          <button id="adminLoginBtn" type="button">
            AUTHENTICATE
          </button>

          <div id="adminAuthError"></div>

        </div>

        <div class="admin-security-note">
          🔒 Restricted Government Control Centre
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
    <div class="government-console">

      <!-- HEADER -->
      <section class="gov-header panel">

        <div>
          <p class="eyebrow">AUTHORIZED OPERATIONS</p>

          <h1>
            GOVERNMENT HEAT RESPONSE
            <span>CONTROL CENTRE</span>
          </h1>

          <p class="gov-subtitle">
            Delhi NCR · Heatwave Intelligence & Response System
          </p>
        </div>

        <div class="gov-status-box">

          <div class="gov-status-row">
            <span class="status-dot online"></span>
            SYSTEM OPERATIONAL
          </div>

          <div class="gov-status-meta">
            LIVE DATA · ${new Date().toLocaleTimeString("en-IN")}
          </div>

        </div>

      </section>


      <!-- SITUATION OVERVIEW -->
      <section class="gov-section">

        <div class="gov-section-heading">
          <div>
            <p class="eyebrow">SITUATION OVERVIEW</p>
            <h2>Current Heat Situation</h2>
          </div>

          <span class="gov-live-badge">
            ● LIVE
          </span>
        </div>


        <div class="gov-stat-grid">

          <div class="gov-stat-card">
            <span class="gov-stat-label">
              CRITICAL WARDS
            </span>

            <strong>
              ${criticalWards.length}
            </strong>

            <small>
              Tier 4 · Extreme
            </small>
          </div>


          <div class="gov-stat-card">
            <span class="gov-stat-label">
              HIGH-RISK WARDS
            </span>

            <strong>
              ${highRiskWards.length}
            </strong>

            <small>
              Tier 3+
            </small>
          </div>


          <div class="gov-stat-card">
            <span class="gov-stat-label">
              PEAK HTSI
            </span>

            <strong>
              ${extremeHTSI}
            </strong>

            <small>
              Highest ward score
            </small>
          </div>


          <div class="gov-stat-card">
            <span class="gov-stat-label">
              AVERAGE HTSI
            </span>

            <strong>
              ${averageHTSI}
            </strong>

            <small>
              Across monitored wards
            </small>
          </div>

        </div>

      </section>


      <!-- ALERT COMMAND -->
      <section class="gov-section">

        <div class="gov-section-heading">

          <div>
            <p class="eyebrow">AUTHORIZED ACTION</p>
            <h2>Alert Command</h2>
          </div>

          <span class="gov-restricted">
            GOVERNMENT ONLY
          </span>

        </div>


        <div class="gov-command-grid">

          <div class="gov-command-info">

            <div class="command-icon">
              ⚠
            </div>

            <div>

              <h3>
                Issue Geo-Targeted Heat Alert
              </h3>

              <p>
                Select a ward and prepare an official
                heat-risk notification for the selected area.
              </p>

            </div>

          </div>


          <div class="gov-command-form">

            <label>
              TARGET WARD

              <select id="govAlertWard">

                ${wards.map((ward) => `
                  <option value="${ward.id}">
                    ${ward.name}
                  </option>
                `).join("")}

              </select>

            </label>


            <label>
              ALERT LEVEL

              <select id="govAlertLevel">

                <option value="HIGH">
                  HIGH
                </option>

                <option value="EXTREME">
                  EXTREME
                </option>

              </select>

            </label>


            <label>
              OFFICIAL MESSAGE

              <textarea
                id="govAlertMessage"
                rows="4"
              >Extreme heat conditions detected. Avoid prolonged outdoor exposure and use designated cooling centres.</textarea>

            </label>


            <button
              id="issueGovAlert"
              class="gov-primary-button"
              type="button"
            >
              🚨 ISSUE HEAT ALERT
            </button>

          </div>

        </div>

      </section>


      <!-- RESPONSE MONITOR -->
      <section class="gov-section">

        <div class="gov-section-heading">

          <div>
            <p class="eyebrow">FIELD OPERATIONS</p>
            <h2>Response Monitoring</h2>
          </div>

        </div>


        <div class="gov-response-grid">

          <div class="gov-response-card">
            <span>COOLING CENTRES</span>
            <strong>${coolingZones.length}</strong>
            <small>Registered locations</small>
          </div>

          <div class="gov-response-card">
            <span>MONITORED WARDS</span>
            <strong>${wards.length}</strong>
            <small>Active intelligence coverage</small>
          </div>

          <div class="gov-response-card">
            <span>RISK ENGINE</span>
            <strong class="online-text">ONLINE</strong>
            <small>Deterministic assessment</small>
          </div>

          <div class="gov-response-card">
            <span>WEATHER FEED</span>
            <strong class="online-text">
              ${state.weather ? "ONLINE" : "OFFLINE"}
            </strong>
            <small>
              ${state.weather ? "Live data available" : "Data unavailable"}
            </small>
          </div>

        </div>

      </section>


      <!-- PRIORITY QUEUE -->
      <section class="gov-section">

        <div class="gov-section-heading">

          <div>
            <p class="eyebrow">PRIORITY QUEUE</p>
            <h2>Wards Requiring Attention</h2>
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

                  <div class="priority-indicator"></div>

                  <div class="priority-main">

                    <strong>
                      ${ward.name}
                    </strong>

                    <span>
                      HTSI ${ward.assessment.htsi}
                      ·
                      ${ward.assessment.tier.label}
                    </span>

                  </div>

                  <button
                    class="gov-view-ward"
                    data-gov-ward="${ward.id}"
                    type="button"
                  >
                    VIEW WARD
                  </button>

                </div>
              `)
              .join("")
          }

          ${
            highRiskWards.length === 0
              ? `
                <div class="gov-empty-state">
                  ✓ No high-risk wards currently detected.
                </div>
              `
              : ""
          }

        </div>

      </section>


      <!-- FOOTER -->
      <footer class="gov-footer">

        <span>THERMAENGINE · NCR HEAT COMMAND</span>

        <button
          id="adminLogoutBtn"
          type="button"
          class="gov-logout-btn"
        >
          SIGN OUT
        </button>

      </footer>

    </div>
  `;
}
function initialiseRealMap() {
  if (state.leafletMap) {
    state.leafletMap.remove();
  }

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

  // Use the real assessment normally
  const a = ward.assessment;

  // Create simulated heatwave values
  let simulatedHTSI = a.htsi;
  let simulatedWBGT = a.metrics.wbgt;
  let simulatedLabel = a.tier.label;
  let simulatedColor = a.tier.color;

  if (state.heatwaveSimulation) {

    // Increase thermal stress
    simulatedHTSI = Math.min(
      100,
      Math.round(a.htsi + 25)
    );

    // Increase perceived heat / WBGT
    simulatedWBGT = Math.min(
      50,
      Number(a.metrics.wbgt) + 5
    );

    // Force stronger heat-risk categories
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

    HTSI:
    ${simulatedHTSI}/100<br>

    WBGT:
    ${simulatedWBGT}°C<br>

    ${simulatedLabel} risk

    ${
      state.heatwaveSimulation
        ? "<br><br><b>🔥 HEATWAVE SIMULATION</b>"
        : ""
    }
  `);

  marker.on("click", () => {
    state.selectedWardId = ward.id;
    wardSelect.value = ward.id;
    render();
  });
});;

  coolingZones.forEach((zone) => {
    const marker = L.marker([zone.lat, zone.lng]).addTo(state.leafletMap);

    marker.bindPopup(`
      <b>❄ ${zone.name}</b><br>
      ${zone.type}<br>
      <button onclick="window.focusCoolingZone('${zone.wardId}')">
        Show ward risk
      </button>
    `);
  });

  window.focusCoolingZone = (wardId) => {
    state.selectedWardId = wardId;
    wardSelect.value = wardId;
    render();
  };
   // Restore user's GPS marker after map re-render
if (state.userLocation) {
  const closestWard = nearestWard(
    state.userLocation.lat,
    state.userLocation.lng
  );

  const closestZone = nearestCoolingZone(
    state.userLocation.lat,
    state.userLocation.lng
  );

  if (closestWard && closestZone) {
    // GPS marker will be restored by handleUserLocation()
  }
}
}

function locateUser() {
  if (!navigator.geolocation) {
    showGpsStatus(
      "GPS is not supported by this browser.",
      "error"
    );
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

  /*
   * Keep the selected ward synchronized with GPS.
   */
  state.selectedWardId = closestWard.id;

  const wardSelectElement = document.querySelector("#wardSelect");

  if (wardSelectElement) {
    wardSelectElement.value = closestWard.id;
  }

  /*
   * Add/update the user's location marker
   * whenever the map is available.
   */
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

    state.leafletMap.setView(
      [lat, lng],
      13
    );
  }

  /*
   * Check whether the user is close to
   * a dangerous heat-risk ward.
   */
  checkNearbyHeatRisk(
    lat,
    lng,
    closestWard,
    closestZone
  );
 // Keep the GPS-nearest ward selected
// without changing the current page.
state.selectedWardId = closestWard.id;

if (wardSelect) {
  wardSelect.value = closestWard.id;
}

/*
 * Only refresh the page if the user is already
 * viewing Map View.
 *
 * GPS must NOT force another section back to Map View.
 */
if (state.currentView === "map") {
  render();
}
}

function checkNearbyHeatRisk(
  lat,
  lng,
  ward,
  zone
) {
  if (!ward || !ward.assessment) return;

  const distance = distanceInKm(
    lat,
    lng,
    ward.lat,
    ward.lng
  );

  const riskLevel =
    Number(ward.assessment.tier?.level || 0);

  /*
   * VERY CLOSE = within 1.5 km
   *
   * Tier 3 = High
   * Tier 4 = Very High
   * Tier 5 = Extreme
   */
  const VERY_CLOSE_KM = 1.5;

  const isHighRisk =
    riskLevel >= 3;

  const isVeryClose =
    distance <= VERY_CLOSE_KM;

  if (!isHighRisk || !isVeryClose) {
    return;
  }

  /*
   * Prevent the same ward from repeatedly
   * triggering an alert every few seconds.
   */
  if (state.lastRiskAlertWard === ward.id) {
    return;
  }

  state.lastRiskAlertWard = ward.id;

  const message =
    `${ward.name} is ${distance.toFixed(1)} km away. ` +
    `${ward.assessment.tier.label} heat risk detected.`;

  showNearbyHeatAlert(
    ward,
    distance,
    message
  );
}
function showNearbyHeatAlert(
  ward,
  distance,
  message
) {
  /*
   * In-app notification
   */
  const toast = document.querySelector("#toast");

  if (toast) {
    toast.innerHTML = `
      <div class="gps-risk-alert">

        <div class="gps-risk-alert-title">
          🚨 HEAT RISK ALERT
        </div>

        <div class="gps-risk-alert-main">
          ${ward.name}
        </div>

        <div class="gps-risk-alert-info">
          ${ward.assessment.tier.label}
          · ${distance.toFixed(1)} km from you
        </div>

        <div class="gps-risk-alert-action">
          Move toward a cooling centre and avoid
          prolonged outdoor exposure.
        </div>

      </div>
    `;

    toast.classList.add("show");

    setTimeout(() => {
      toast.classList.remove("show");
    }, 10000);
  }

  /*
   * Browser notification
   */
  if ("Notification" in window) {

    if (Notification.permission === "granted") {

      new Notification(
        "ThermaEngine · Nearby Heat Risk",
        {
          body: message,
          icon: "/favicon.ico"
        }
      );

    } else if (
      Notification.permission === "default"
    ) {

      Notification.requestPermission()
        .then((permission) => {

          if (permission === "granted") {

            new Notification(
              "ThermaEngine · Nearby Heat Risk",
              {
                body: message
              }
            );

          }

        })
        .catch(() => {});
    }
  }
}

function bindEvents() {
  /* =========================
     NAVIGATION MENU
     ========================= */

  // ... (existing code, but ensure we only bind logout once) ...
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

  const menuButton = document.querySelector("#menuButton");
const navigationDropdown =
  document.querySelector("#navigationDropdown");

if (menuButton && navigationDropdown) {

  menuButton.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();

    navigationDropdown.classList.toggle("open");
  };

}document.querySelectorAll(".nav-option").forEach((button) => {
  button.onclick = (event) => {
    event.stopPropagation();

    const view = button.dataset.view;

    if (!view) return;

    state.currentView = view;

    setActiveTab();

    navigationDropdown?.classList.remove("open");

    render();
  };
});
      document.querySelectorAll("[data-alert-view]").forEach((button) => {
    button.addEventListener("click", () => {

      const wardId = button.dataset.alertView;

      state.selectedWardId = wardId;
      state.currentView = "map";

      wardSelect.value = wardId;

      setActiveTab();
      render();

    });
  });
  document.querySelectorAll("[data-ward-row]").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedWardId = row.dataset.wardRow;
      state.currentView = "map";
      wardSelect.value = state.selectedWardId;
      setActiveTab();
      render();
    });
  });

  const locateButton = document.querySelector("#locateMe");

  if (locateButton) {
    locateButton.addEventListener("click", locateUser);
  }
    /* =========================
     THERMAAI
     ========================= */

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
    thermaAIClose.onclick = () => {
      thermaAIChat?.classList.remove("open");
    };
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

  typingMessage.innerHTML = `
    <div class="message-label">THERMAAI</div>
    Analysing dashboard data...
  `;

  messages.appendChild(typingMessage);

  messages.scrollTop = messages.scrollHeight;

  fetch("/api/ai", {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      message: text,
      context: {
        selectedWard: selectedWard(),
        currentHour: state.hour
      }
    })
  })
    .then(async (response) => {

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "AI request failed"
        );
      }

      return data;

    })
    .then((data) => {

      typingMessage.innerHTML = `
        <div class="message-label">THERMAAI</div>
        ${data.answer.replace(/\n/g, "<br>")}
      `;

    })
    .catch((error) => {

      console.error(error);

      typingMessage.innerHTML = `
        <div class="message-label">THERMAAI</div>
        Unable to connect to the AI service right now.
      `;

    });

  }

  if (thermaAISend) {
    thermaAISend.onclick = () => {
      sendThermaAIMessage(thermaAIInput?.value);
    };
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

    button.onclick = () => {

      const text = button.textContent.trim();

      sendThermaAIMessage(text);

    };

  });

  // ===============================
  // GOVERNMENT ALERT COMMAND
  // ===============================
  const issueGovAlert = document.querySelector("#issueGovAlert");

  if (issueGovAlert) {
    issueGovAlert.addEventListener("click", async () => {
      const wardId = document.querySelector("#govAlertWard")?.value;
      const level = document.querySelector("#govAlertLevel")?.value;
      const message = document.querySelector("#govAlertMessage")?.value;

      const ward = state.wards.find((item) => item.id === wardId);

      if (!ward) return;

      // Disable button during processing
      issueGovAlert.disabled = true;
      issueGovAlert.textContent = "ISSUING...";

      try {
        // In a real deployment this would POST to /api/admin/alert
        console.log("Government alert issued:", {
          ward: ward.name,
          level,
          message
        });

        showGpsStatus(
          `Official ${level} heat alert issued for ${ward.name}.`,
          "success"
        );
      } catch (err) {
        showGpsStatus("Failed to issue alert. Try again.", "error");
      } finally {
        issueGovAlert.disabled = false;
        issueGovAlert.textContent = "🚨 ISSUE HEAT ALERT";
      }
    });
  }


  document
    .querySelectorAll("[data-gov-ward]")
    .forEach((button) => {

      button.addEventListener(
        "click",
        () => {

          const wardId =
            button.dataset.govWard;

          state.selectedWardId = wardId;

          state.currentView = "map";

          if (wardSelect) {
            wardSelect.value = wardId;
          }

          render();

        }
      );

    });
    // ===============================
// 🔐 ADMIN LOGIN
// ===============================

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
}  // <-- closes bindEvents()

function setActiveTab() {
  document.querySelectorAll(".nav-option").forEach((button) => {
    const view = button.dataset.view;

    // Unauthenticated users cannot access admin
    if (view === "admin" && !adminAuthorized) {
      button.disabled = true;
      return;
    }

    button.disabled = false;
    button.classList.toggle(
      "active",
      view === state.currentView
    );
  });
}
function basicView(ward, weather = state.weather) {
  const assessment = ward?.assessment;

  const riskLabel = assessment?.tier?.label || "Unknown";
  const riskColor = assessment?.tier?.color || "#64748b";
  const htsi = assessment?.htsi ?? "--";
  const wbgt = assessment?.metrics?.wbgt ?? "--";

  const temperature =
    weather?.temperature ??
    weather?.temp ??
    "--";

  const humidity =
    weather?.humidity ??
    "--";

  const wind =
    weather?.windSpeed ??
    weather?.wind_speed ??
    "--";

  const nearestZone = state.userLocation
    ? nearestCoolingZone(
        state.userLocation.lat,
        state.userLocation.lng
      )
    : null;

  return `
    <section class="citizen-page">

      <div class="citizen-hero">
        <div>
          <div class="citizen-kicker">CITIZEN SAFETY</div>
          <h1>Know Your Heat Risk</h1>
          <p>
            Real-time heat information for your location in Delhi-NCR.
          </p>
        </div>

        <div class="citizen-live">
          <span class="live-dot"></span>
          LIVE
        </div>
      </div>

      <div class="citizen-location-card">

        <div class="citizen-location-icon">📍</div>

        <div class="citizen-location-info">
          <span class="citizen-label">YOUR LOCATION</span>
          <strong>
            ${state.userLocation ? "Your current location" : "Location not detected"}
          </strong>
          <small>${ward?.name || "Ward information unavailable"}</small>
        </div>

        <button
          class="citizen-location-btn"
          onclick="locateUser()"
        >
          UPDATE LOCATION
        </button>

      </div>

      <div class="citizen-risk-card">

        <div class="citizen-risk-header">

          <div>
            <span class="citizen-label">CURRENT HEAT RISK</span>
            <h2>${riskLabel.toUpperCase()}</h2>
          </div>

          <div
            class="citizen-risk-badge"
            style="background:${riskColor};"
          >
            ${htsi}/100
          </div>

        </div>

        <div class="citizen-risk-bar">
          <div
            class="citizen-risk-fill"
            style="
              width:${Math.min(100, Number(htsi) || 0)}%;
              background:${riskColor};
            "
          ></div>
        </div>

        <div class="citizen-risk-metrics">

          <div>
            <span>HTSI</span>
            <strong>${htsi}</strong>
          </div>

          <div>
            <span>WBGT</span>
            <strong>${wbgt}°C</strong>
          </div>

          <div>
            <span>WARD</span>
            <strong>${ward?.name || "--"}</strong>
          </div>

        </div>

      </div>

      <div class="citizen-grid">

        <div class="citizen-card weather-card">

          <div class="citizen-card-title">
            <span>🌡</span>
            CURRENT WEATHER
          </div>

          <div class="citizen-temperature">
            ${temperature}${temperature !== "--" ? "°C" : ""}
          </div>

          <div class="citizen-weather-row">
            <span>Humidity</span>
            <strong>
              ${humidity}${humidity !== "--" ? "%" : ""}
            </strong>
          </div>

          <div class="citizen-weather-row">
            <span>Wind</span>
            <strong>
              ${wind}${wind !== "--" ? " km/h" : ""}
            </strong>
          </div>

        </div>

        <div class="citizen-card safety-card">

          <div class="citizen-card-title">
            <span>⚠</span>
            WHAT YOU SHOULD DO
          </div>

          <div class="citizen-actions">

            <div class="citizen-action">
              <span>1</span>
              <p>Stay hydrated and drink water regularly.</p>
            </div>

            <div class="citizen-action">
              <span>2</span>
              <p>Avoid unnecessary outdoor activity during peak heat.</p>
            </div>

            <div class="citizen-action">
              <span>3</span>
              <p>Prefer shaded or cooler areas when outdoors.</p>
            </div>

            <div class="citizen-action">
              <span>4</span>
              <p>Check on children, elderly people and vulnerable persons.</p>
            </div>

          </div>

        </div>

      </div>

      <div class="citizen-card cooling-card">

        <div class="citizen-card-title">
          <span>❄</span>
          NEAREST COOLING CENTRE
        </div>

        ${
          nearestZone
            ? `
              <div class="cooling-zone-info">

                <div>
                  <strong>${nearestZone.name}</strong>
                  <span>${nearestZone.type}</span>
                </div>

                <button
                  onclick="window.focusCoolingZone('${nearestZone.wardId}')"
                >
                  VIEW ON MAP
                </button>

              </div>
            `
            : `
              <div class="citizen-empty">
                Enable location access to find the nearest cooling centre.
              </div>
            `
        }

      </div>

      <div class="citizen-alert">

        <div class="citizen-alert-icon">📢</div>

        <div>
          <strong>HEAT SAFETY ALERT</strong>
          <p>
            Follow local heat advisories and reduce exposure during
            peak afternoon temperatures.
          </p>
        </div>

      </div>

    </section>
  `;
}
function render() {
  if (state.currentView === "map") {
    app.innerHTML = mapView();
  }

  if (state.currentView === "dashboard") {
    app.innerHTML = dashboardView();
  }

  if (state.currentView === "logic") {
    app.innerHTML = logicView();
  }

  if (state.currentView === "resources") {
    app.innerHTML = resourceView();
  }

  if (state.currentView === "citizen") {
  const citizenWard =
    state.wards.find((ward) => ward.id === state.selectedWardId) ||
    state.wards[0];

  app.innerHTML = basicView(citizenWard, state.weather);
}
if (state.currentView === "admin") {

  if (adminAuthorized) {
    app.innerHTML = governmentControlCentre();
  } else {
    app.innerHTML = adminLoginView();
  }

}
  setActiveTab();
  bindEvents();

  if (state.currentView === "map") {
    initialiseRealMap();
    // Start clock only when map is active; stop it otherwise
    if (!state._mapClockTimer) {
      state._mapClockTimer = setInterval(updateMapLiveClock, 1000);
    }
  } else {
    clearInterval(state._mapClockTimer);
    state._mapClockTimer = null;
    stopAutomaticGPS();
  }
  const map2dBtn = document.querySelector("#map2dBtn");
  const map3dBtn = document.querySelector("#toggle3d");

  if (map2dBtn) {
    map2dBtn.addEventListener("click", () => {
      if (window.heatwave3DMap) {
        window.heatwave3DMap.remove();
        window.heatwave3DMap = null;
    }

    initialiseRealMap();
  });
}

if (map3dBtn) {
  map3dBtn.addEventListener("click", () => {
    open3DMap();
  });
}
}
async function loadLiveWeather() {
  state.weatherLoading = true;
  state.weatherError = null;

  try {
    const response = await fetch("/api/weather");

    if (!response.ok) {
      throw new Error("Weather request failed");
    }

    const data = await response.json();

    if (!data.ok) {
      throw new Error(data.error || "Weather unavailable");
    }

    state.weather = data;
  } catch (error) {
    console.error("Live weather error:", error);
    state.weatherError = "Live weather unavailable";
  } finally {
    state.weatherLoading = false;
  }
}
async function simulateHeatwaveTimeline() {
  // Get the current real hour in Delhi/India
  const now = new Date();
  const currentHour = now.getHours();

  state.heatwaveSimulation = true;

  const hourSlider = document.querySelector("#hour");
  const timeLabel = document.querySelector("#timeLabel");

  // Replay from midnight up to the current hour
  for (let hour = 0; hour <= currentHour; hour++) {
    state.hour = hour;

    // Move the timeline slider
    if (hourSlider) {
      hourSlider.value = hour;
    }

    // Update timeline label
    if (timeLabel) {
      timeLabel.textContent =
        `${String(hour).padStart(2, "0")}:00 IST · 🔥 HEATWAVE SIMULATION`;
    }

    // Fetch actual ward data for this hour
    const response = await fetch(`/api/wards?hour=${hour}`);
    state.wards = await response.json();

    // Update ward selector
    wardSelect.innerHTML = state.wards.map((ward) => {
      return `<option value="${ward.id}">${ward.name}</option>`;
    }).join("");

    wardSelect.value = state.selectedWardId;

    // Render the map with this hour's risk
    render();

    // Wait before moving to the next hour
    await new Promise((resolve) => setTimeout(resolve, 700));
  }

  showToast("🔥 HEATWAVE SIMULATION COMPLETE");
}
async function loadWards() {
  const response = await fetch(`/api/wards?hour=${state.hour}`);
  state.wards = await response.json();

  wardSelect.innerHTML = state.wards.map((ward) => {
    return `<option value="${ward.id}">${ward.name}</option>`;
  }).join("");

  wardSelect.value = state.selectedWardId;

  render();
}

wardSelect.addEventListener("change", (event) => {
  state.selectedWardId = event.target.value;
  render();
});

hourSlider.addEventListener("input", async (event) => {
  state.hour = Number(event.target.value);
  timeLabel.textContent = `${String(state.hour).padStart(2, "0")}:00 IST`;
  await loadWards();
});
function stopAutomaticGPS() {
  if (state.gpsWatchId !== null) {
    navigator.geolocation.clearWatch(state.gpsWatchId);
    state.gpsWatchId = null;
  }
  if (state.gpsRetryTimer) {
    clearTimeout(state.gpsRetryTimer);
    state.gpsRetryTimer = null;
  }
}

function startAutomaticGPS() {

  if (!navigator.geolocation) {
    return;
  }

  /*
   * watchPosition keeps monitoring the location.
   *
   * If GPS/location becomes available later,
   * handleUserLocation() automatically runs.
   */
  state.gpsWatchId =
    navigator.geolocation.watchPosition(
      handleUserLocation,
      handleLocationError,
      {
        enableHighAccuracy: true,
        maximumAge: 30000,
        timeout: 15000
      }
    );
}
function handleLocationError(error) {

  console.log(
    "GPS status:",
    error.code,
    error.message
  );

  /*
   * Do NOT keep showing annoying alerts.
   */

  if (error.code === 1) {
    // Permission denied
    showGpsStatus(
      "Location permission denied. You can enable it later.",
      "warning"
    );
  }

  if (
    error.code === 2 ||
    error.code === 3
  ) {
    /*
     * Location unavailable / timeout.
     *
     * Retry automatically.
     */
    if (!state.gpsRetryTimer) {

      state.gpsRetryTimer =
        setTimeout(() => {

          state.gpsRetryTimer = null;

          locateUser();

        }, 10000);
    }
  }
}
function showGpsStatus(message, type = "info") {

  const toast =
    document.querySelector("#toast");

  if (!toast) return;

  toast.innerHTML = `
    <div class="gps-status ${type}">
      ${message}
    </div>
  `;

  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 5000);
}
document.querySelector("#simulate").addEventListener("click", async () => {
  const simulateButton = document.querySelector("#simulate");
  if (!simulateButton) return;

  // Prevent double-firing: disable button during simulation
  simulateButton.disabled = true;

  state.currentView = "map";
  state.heatwaveSimulation = true;

  const hourSlider = document.querySelector("#hour");
  const timeLabel = document.querySelector("#timeLabel");

  const currentHour = new Date().getHours();

  for (let hour = 0; hour <= currentHour; hour++) {
    console.log("🔥 SIMULATING HOUR:", hour);

    state.hour = hour;

    if (hourSlider) {
      hourSlider.value = hour;
    }

    if (timeLabel) {
      timeLabel.textContent =
        `${String(hour).padStart(2, "0")}:00 IST · 🔥 SIMULATION`;
    }

    // Get ward data for this hour
    const response = await fetch(`/api/wards?hour=${hour}`);
    state.wards = await response.json();

    // Update the map
    render();

    // Pause so the change is visible
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Reset simulation flag after completion
  state.heatwaveSimulation = false;
  if (timeLabel) {
    timeLabel.textContent = `${String(state.hour).padStart(2, "0")}:00 IST`;
  }

  console.log("🔥 SIMULATION FINISHED");

  // Re-enable button
  simulateButton.disabled = false;
});

const exportButton = document.querySelector("#export");

if (exportButton) {
  exportButton.addEventListener("click", () => {
    window.open(`/api/export/geojson?hour=${state.hour}`, "_blank");
  });
}

// Weather poll — update data without forcing full re-render unless on dashboard
state._weatherPollTimer = setInterval(async () => {
  await loadLiveWeather();
  // Only trigger full re-render + GPS when actually on dashboard view
  if (state.currentView === "dashboard" && !state._gpsStarted) {
    state._gpsStarted = true;
    startAutomaticGPS();
  } else if (state.currentView !== "dashboard") {
    stopAutomaticGPS();
  }
}, 60 * 1000);

async function initialiseApp() {
  await loadLiveWeather();
  await loadWards();
  // Clock timer lives in state for proper cleanup on view switch
  state._mapClockTimer = setInterval(updateMapLiveClock, 1000);
}
initialiseApp()
  .then(() => {
    console.log("ThermaEngine: app initialization complete.");
    // Clock will run immediately via setInterval; don't double-start GPS here
  })
  .catch((error) => {
    console.error(
      "ThermaEngine: app initialization failed:",
      error
    );
  });

