/* Command-centre views: the live map, the situation dashboard, and their
   sub-panels. Pure builders — read `state`, emit HTML. */
import { state, selectedWard } from "../core/state.js";
import { coolingZones, riskBadge, wardDossier } from "../shared-ui.js";

export function mapView() {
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

export function liveWeatherPanel() {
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

export function activeHeatAlerts() {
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

export function dashboardView() {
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
