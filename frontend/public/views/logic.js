/* Risk-logic explainer view. NOTE: it uses the client-side
   calculateHeatRisk() from shared-ui (a *different* formula than the server
   engine) — preserved as-is for behavior parity. Phase 3 unifies the tier
   scales; until then this page intentionally matches the old behavior. */
import { state } from "../core/state.js";
import { calculateHeatRisk } from "../shared-ui.js";

export function logicView() {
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
