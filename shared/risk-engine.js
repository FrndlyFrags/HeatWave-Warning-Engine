export const DEFAULT_WEIGHTS = {
  thermal: 0.5,
  exposure: 0.3,
  vulnerability: 0.2
};

function vaporPressure(tempC, humidity) {
  const hPa =
    (humidity / 100) *
    6.105 *
    Math.exp((17.27 * tempC) / (237.7 + tempC));

  return hPa / 10;
}

export function calculateWbgt(
  tempC,
  humidity,
  solarWm2 = 850,
  windMs = 2,
  canopyPct = 0
) {
  const base =
    0.567 * tempC +
    0.393 * vaporPressure(tempC, humidity) +
    3.94;

  const radiantLoad = solarWm2 * 0.005;
  const shadeBuffer = canopyPct >= 40 ? 5.8 : canopyPct * 0.035;
  const windCooling = Math.min(1.2, windMs * 0.22);

  return Number(
    (base + radiantLoad - shadeBuffer - windCooling).toFixed(1)
  );
}

export function calculateHeatIndex(tempC, humidity) {
  const heatIndex =
    -8.784695 +
    1.61139411 * tempC +
    2.338549 * humidity -
    0.14611605 * tempC * humidity -
    0.012308094 * tempC * tempC -
    0.016424828 * humidity * humidity +
    0.002211732 * tempC * tempC * humidity +
    0.00072546 * tempC * humidity * humidity -
    0.000003582 * tempC * tempC * humidity * humidity;

  return Number(Math.max(tempC, heatIndex).toFixed(1));
}

export function calculateUtci(
  tempC,
  humidity,
  solarWm2,
  windMs,
  canopyPct
) {
  const radiantTemperature =
    Math.max(0, solarWm2 - 250) / 125 - canopyPct * 0.09;

  return Number(
    (
      tempC +
      radiantTemperature +
      (humidity - 45) * 0.045 -
      windMs * 0.65
    ).toFixed(1)
  );
}

function interpolate(value, points) {
  if (value <= points[0][0]) return points[0][1];

  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];

    if (value <= x2) {
      return y1 + ((value - x1) * (y2 - y1)) / (x2 - x1);
    }
  }

  return points[points.length - 1][1];
}

function getRiskTier(htsi) {
  if (htsi >= 80) {
    return { level: 5, label: "Extreme", color: "#ec4899" };
  }

  if (htsi >= 65) {
    return { level: 4, label: "High", color: "#ef4444" };
  }

  if (htsi >= 48) {
    return { level: 3, label: "Elevated", color: "#f59e0b" };
  }

  if (htsi >= 20) {
    return { level: 2, label: "Moderate", color: "#eab308" };
  }

  return { level: 1, label: "Low", color: "#22c55e" };
}

function getRules(ward, metrics) {
  return [
    {
      id: "104",
      title: "Mandatory Midday Labor Cessation",
      active: metrics.wbgt >= 32.2 && ward.outdoor_worker_pct > 50,
      directive: "Mandatory outdoor labor cessation from 11:30 to 16:30 IST."
    },
    {
      id: "109",
      title: "Thermal Confinement and Water Misting",
      active: ward.density_km2 > 35000 && ward.tin_roof_pct > 50,
      directive: "Deploy water misting and activate thermal confinement protocol."
    },
    {
      id: "82",
      title: "Commercial Misting Network",
      active: ward.canyon_ratio > 2 && metrics.temp >= 43,
      directive: "Activate supplemental commercial misting network."
    },
    {
      id: "112",
      title: "Transit Dispatch Warning",
      active: ward.transit_friction > 0.7 && metrics.solar > 850,
      directive: "Issue Level-5 transit dispatch warning."
    },
    {
      id: "41",
      title: "Canopy Shading Buffer",
      active: ward.canopy_pct >= 40,
      directive: "Apply 5.8°C canopy shading buffer to radiant heat."
    }
  ];
}

export function assessWard(
  ward,
  hour = 14,
  weights = DEFAULT_WEIGHTS
) {
  const diurnalTemperature = [
    -9.5, -10, -10.2, -10.1, -9.6, -8.3,
    -6.4, -4.4, -2.7, -1.4, -0.6, -0.15,
    0, 0, 0, -0.35, -1.2, -2.8,
    -4.5, -5.9, -7.1, -8.1, -8.8, -9.3
  ][hour];

  const temperature = ward.base_temp + diurnalTemperature;

  const solar =
    hour < 6 || hour > 18
      ? 0
      : Math.round(
          Math.sin((Math.PI * (hour - 6)) / 12) *
            ward.solar_wm2
        );

  const metrics = {
    temp: Number(temperature.toFixed(1)),
    humidity: ward.humidity,
    solar,
    wbgt: calculateWbgt(
      temperature,
      ward.humidity,
      solar,
      ward.wind_ms,
      ward.canopy_pct
    ),
    heatIndex: calculateHeatIndex(temperature, ward.humidity),
    utci: calculateUtci(
      temperature,
      ward.humidity,
      solar,
      ward.wind_ms,
      ward.canopy_pct
    )
  };

  const thermalScore = interpolate(metrics.wbgt, [
    [25, 12],
    [26, 15],
    [28, 35],
    [30, 55],
    [32.2, 75],
    [34, 95],
    [36, 100]
  ]);

  const densityScore = Math.min(100, ward.density_km2 / 450);

  const exposureScore =
    0.58 * densityScore +
    0.42 * Math.min(100, ward.outdoor_worker_pct * 1.65);

  const canopyDeficit = Math.max(0, 40 - ward.canopy_pct) * 2.5;

  const vulnerabilityScore =
    0.45 * canopyDeficit +
    0.35 * ward.tin_roof_pct +
    0.2 * Math.min(100, ward.elderly_pct * 5);

  const scores = {
    thermal: Number(thermalScore.toFixed(1)),
    exposure: Number(exposureScore.toFixed(1)),
    vulnerability: Number(vulnerabilityScore.toFixed(1))
  };

  const totalWeight =
    weights.thermal +
    weights.exposure +
    weights.vulnerability;

  const normalizedWeights = {
    thermal: weights.thermal / totalWeight,
    exposure: weights.exposure / totalWeight,
    vulnerability: weights.vulnerability / totalWeight
  };

  const contributions = {
    thermal: Number(
      (normalizedWeights.thermal * scores.thermal).toFixed(1)
    ),
    exposure: Number(
      (normalizedWeights.exposure * scores.exposure).toFixed(1)
    ),
    vulnerability: Number(
      (normalizedWeights.vulnerability * scores.vulnerability).toFixed(1)
    )
  };

  const htsi = Number(
    (
      contributions.thermal +
      contributions.exposure +
      contributions.vulnerability
    ).toFixed(1)
  );

  return {
    wardId: ward.id,
    metrics,
    scores,
    weights: normalizedWeights,
    contributions,
    htsi,
    tier: getRiskTier(htsi),
    triggers: getRules(ward, metrics)
  };
}