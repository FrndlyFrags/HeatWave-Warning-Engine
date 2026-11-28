/**
 * Shared UI helpers for ThermaEngine
 * Used by both landing.js (public) and app.js (dashboard)
 */

export const coolingZones = [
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

export function distanceInKm(lat1, lng1, lat2, lng2) {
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

export function nearestCoolingZone(lat, lng) {
  return [...coolingZones]
    .map((zone) => ({
      ...zone,
      distance: distanceInKm(lat, lng, zone.lat, zone.lng)
    }))
    .sort((a, b) => a.distance - b.distance)[0];
}

export function nearestWard(wards, lat, lng) {
  return [...wards]
    .map((ward) => ({
      ...ward,
      distance: distanceInKm(lat, lng, ward.lat, ward.lng)
    }))
    .sort((a, b) => a.distance - b.distance)[0];
}

export function riskBadge(assessment) {
  if (!assessment?.tier) return '';
  return `
    <span class="tier" style="color:${assessment.tier.color}">
      TIER ${assessment.tier.level} · ${assessment.tier.label}
    </span>
  `;
}

export function calculateHeatRisk({
  temperature = 0,
  humidity = 0,
  windSpeed = 0,
  solarRadiation = 0
} = {}) {
  temperature = Number(temperature) || 0;
  humidity = Number(humidity) || 0;
  windSpeed = Number(windSpeed) || 0;
  solarRadiation = Number(solarRadiation) || 0;

  const temperatureScore = Math.min(100, Math.max(0, (temperature - 25) * 5));
  const humidityScore = Math.min(100, Math.max(0, humidity));
  const windRelief = Math.min(20, windSpeed * 2);
  const solarScore = Math.min(100, solarRadiation / 10);

  let htsi =
    (temperatureScore * 0.40) +
    (humidityScore * 0.30) +
    (solarScore * 0.20) -
    (windRelief * 0.10);

  htsi = Math.round(Math.min(100, Math.max(0, htsi)));

  let label, color;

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

export function wardDossier(ward) {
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
    riskDrivers.push(`${ward.outdoor_worker_pct}% outdoor-worker exposure`);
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