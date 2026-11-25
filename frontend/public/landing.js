/**
 * ThermaEngine Landing Page — Public Citizen View
 * Fetches live ward data and weather, renders public safety interface
 */

import {
  nearestCoolingZone,
  nearestWard,
  riskBadge,
  calculateHeatRisk
} from './shared-ui.js';

const state = {
  wards: [],
  weather: null,
  weatherLoading: false,
  weatherError: null,
  userLocation: null,
  gpsWatchId: null,
  gpsRetryTimer: null,
  _weatherPollTimer: null
};

const app = document.querySelector('#app');

function selectedWard() {
  if (state.userLocation) {
    return nearestWard(state.wards, state.userLocation.lat, state.userLocation.lng);
  }
  // Return worst-off ward as default
  return [...state.wards].sort((a, b) =>
    (b.assessment?.htsi || 0) - (a.assessment?.htsi || 0)
  )[0];
}

function renderHeroReadout(ward, weather) {
  const el = document.querySelector('#hero-readout');
  if (!el || !ward?.assessment) return;

  const a = ward.assessment;
  const m = a.metrics || {};
  const tier = a.tier || {};
  const htsi = a.htsi || 0;
  const wbgt = m.wbgt || 0;
  const heatIndex = m.heatIndex || 0;
  const utci = m.utci || 0;

  const rampPercent = Math.min(100, (htsi / 100) * 100);

  el.innerHTML = `
    <div class="thermal-readout well">
      <div class="readout-header">
        <span class="readout-label">live thermal readout<span class="label-demo">delhi ncr</span></span>
        <span class="status-dot" style="background:${tier.color || '#22c55e'}"></span>
      </div>
      <div class="readout-temp">
        <span class="num display-xl" style="color:${tier.color || '#22c55e'}">${htsi.toFixed(1)}</span>
        <span class="unit">HTSI · ${ward.name}</span>
      </div>
      <div class="readout-metrics">
        <div class="metric-row">
          <span class="metric-label">wbgt</span>
          <span class="metric-val num">${wbgt.toFixed(1)}°C</span>
        </div>
        <div class="metric-row">
          <span class="metric-label">heat index</span>
          <span class="metric-val num">${heatIndex.toFixed(1)}°C</span>
        </div>
        <div class="metric-row">
          <span class="metric-label">utci</span>
          <span class="metric-val num">${utci.toFixed(1)}°C</span>
        </div>
      </div>
      <div class="heat-ramp">
        <div class="ramp-track">
          <div class="ramp-fill" style="width:${rampPercent}%"></div>
          <div class="ramp-thumb" style="left:${rampPercent}%"></div>
        </div>
        <div class="ramp-labels">
          <span>normal</span><span>moderate</span><span>high</span><span>extreme</span>
        </div>
      </div>
      ${tier.level >= 3 ? `
      <div class="active-alert">
        <span class="alert-badge alert--${tier.level >= 4 ? 'critical' : 'warning'}" style="background:${tier.color}">
          tier ${tier.level} ${tier.label.toLowerCase()}
        </span>
        <span class="alert-text">${getTierAction(tier.level)}</span>
      </div>
      ` : ''}
    </div>
  `;
}

function getTierAction(level) {
  switch(level) {
    case 4: return 'Immediate heat-safety action required · Avoid all outdoor exposure';
    case 3: return 'Protect vulnerable groups · Limit outdoor activity 11:00–16:00';
    case 2: return 'Increase precautions · Stay hydrated and seek shade';
    default: return 'Conditions normal · Routine monitoring';
  }
}

function renderRiskCard(ward) {
  const el = document.querySelector('#public-risk');
  if (!el || !ward?.assessment) return;

  const a = ward.assessment;
  const tier = a.tier || {};
  const htsi = a.htsi || 0;

  el.innerHTML = `
    <section class="panel risk-card">
      <div class="risk-header">
        <div>
          <span class="eyebrow">current heat risk</span>
          <h2>${tier.label.toUpperCase()}</h2>
          <p class="muted">${ward.name} · ${ward.id}</p>
        </div>
        <div class="risk-badge-circle" style="border-color:${tier.color || '#22c55e'}">
          <strong>${htsi.toFixed(1)}</strong>
          <span>/ 100</span>
        </div>
      </div>
      <div class="risk-progress">
        <div class="risk-fill" style="width:${Math.min(100, htsi)}%; background:${tier.color || '#22c55e'}"></div>
      </div>
      <div class="risk-metrics">
        <div>
          <span>WBGT</span>
          <strong>${(a.metrics?.wbgt || 0).toFixed(1)}°C</strong>
        </div>
        <div>
          <span>HEAT INDEX</span>
          <strong>${(a.metrics?.heatIndex || 0).toFixed(1)}°C</strong>
        </div>
        <div>
          <span>UTCI</span>
          <strong>${(a.metrics?.utci || 0).toFixed(1)}°C</strong>
        </div>
      </div>
      <button class="btn btn--ghost detect-location-btn" id="detectLocationBtn">
        📍 Detect My Location
      </button>
    </section>
  `;

  document.querySelector('#detectLocationBtn')?.addEventListener('click', locateUser);
}

function renderWeatherCard(weather) {
  const el = document.querySelector('#public-weather');
  if (!el) return;

  if (state.weatherLoading) {
    el.innerHTML = `<section class="panel"><p class="eyebrow">LIVE WEATHER</p><p>Loading...</p></section>`;
    return;
  }

  if (state.weatherError || !weather?.current) {
    el.innerHTML = `<section class="panel"><p class="eyebrow">LIVE WEATHER</p><p class="muted">Weather data unavailable</p></section>`;
    return;
  }

  const w = weather.current;
  const temp = w.temperature ?? '--';
  const humidity = w.humidity ?? '--';
  const wind = w.windSpeed ?? w.wind_speed ?? '--';
  const solar = w.solarRadiation ?? '--';

  el.innerHTML = `
    <section class="panel weather-card">
      <p class="eyebrow">live weather · delhi</p>
      <h2>Current Conditions</h2>
      <div class="kpis">
        <div class="kpi"><label>TEMPERATURE</label><b>${temp}°</b>C</div>
        <div class="kpi"><label>HUMIDITY</label><b>${humidity}%</b></div>
        <div class="kpi"><label>WIND</label><b>${wind}</b> km/h</div>
        <div class="kpi"><label>SOLAR</label><b>${solar}</b> W/m²</div>
      </div>
      <p class="weather-meta">Source: ${weather.source || 'IMD'} · Updated: ${w.timestamp || 'Just now'} IST</p>
    </section>
  `;
}

function renderSafetyActions() {
  const el = document.querySelector('#public-safety');
  if (!el) return;

  el.innerHTML = `
    <section class="panel safety-card">
      <p class="eyebrow">heat safety</p>
      <h2>What You Should Do</h2>
      <div class="safety-actions">
        <div class="safety-action">
          <span class="action-num">1</span>
          <p>Stay hydrated — drink water regularly, even if not thirsty</p>
        </div>
        <div class="safety-action">
          <span class="action-num">2</span>
          <p>Avoid unnecessary outdoor activity during peak heat (11:00–16:00)</p>
        </div>
        <div class="safety-action">
          <span class="action-num">3</span>
          <p>Prefer shaded or cooler areas when outdoors</p>
        </div>
        <div class="safety-action">
          <span class="action-num">4</span>
          <p>Check on children, elderly people and vulnerable persons</p>
        </div>
      </div>
    </section>
  `;
}

function renderCoolingCentre(ward, weather) {
  const el = document.querySelector('#public-cooling');
  if (!el) return;

  let nearestZone = null;
  if (state.userLocation) {
    nearestZone = nearestCoolingZone(state.userLocation.lat, state.userLocation.lng);
  } else if (ward) {
    // Find cooling zone in same ward or nearest
    nearestZone = coolingZones.find(z => z.wardId === ward.id) || coolingZones[0];
  }

  if (nearestZone) {
    const distance = state.userLocation
      ? nearestZone.distance.toFixed(1)
      : '—';

    el.innerHTML = `
      <section class="panel cooling-card">
        <p class="eyebrow">nearest cooling centre</p>
        <h2>${nearestZone.name}</h2>
        <div class="cooling-info">
          <div>
            <span class="cooling-type">${nearestZone.type}</span>
            <p class="cooling-distance">${distance !== '—' ? `${distance} km from you` : `Ward: ${nearestZone.wardId}`}</p>
          </div>
          <button class="btn btn--primary" onclick="window.open('https://maps.google.com/?q=${nearestZone.lat},${nearestZone.lng}', '_blank')">
            OPEN IN MAPS
          </button>
        </div>
      </section>
    `;
  } else {
    el.innerHTML = `
      <section class="panel cooling-card">
        <p class="eyebrow">nearest cooling centre</p>
        <h2>Enable location to find nearest centre</h2>
        <button class="btn btn--ghost detect-location-btn" id="detectLocationBtn2">📍 Detect My Location</button>
      </section>
    `;
    document.querySelector('#detectLocationBtn2')?.addEventListener('click', locateUser);
  }
}

async function fetchWards() {
  const hour = new Date().getHours();
  try {
    const response = await fetch(`/api/wards?hour=${hour}`);
    if (!response.ok) throw new Error('Failed to fetch wards');
    state.wards = await response.json();
  } catch (error) {
    console.error('Wards fetch error:', error);
    state.wards = [];
  }
}

async function fetchWeather() {
  state.weatherLoading = true;
  renderWeatherCard(null);

  try {
    const response = await fetch('/api/weather');
    if (!response.ok) throw new Error('Weather request failed');
    const data = await response.json();
    if (!data.ok) throw new Error(data.error || 'Weather unavailable');
    state.weather = data;
    state.weatherError = null;
  } catch (error) {
    console.error('Weather fetch error:', error);
    state.weatherError = error.message;
    state.weather = null;
  } finally {
    state.weatherLoading = false;
    renderWeatherCard(state.weather);
  }
}

function renderAll() {
  const ward = selectedWard();
  renderHeroReadout(ward, state.weather);
  renderRiskCard(ward);
  renderWeatherCard(state.weather);
  renderSafetyActions();
  renderCoolingCentre(ward, state.weather);
}

function locateUser() {
  if (!navigator.geolocation) {
    showToast('GPS is not supported by this browser.', 'error');
    return;
  }

  showToast('Requesting location...', 'info');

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

  const closestWard = nearestWard(state.wards, lat, lng);
  const closestZone = nearestCoolingZone(lat, lng);

  showToast(`Location found: ${closestWard?.name || 'Delhi NCR'}`, 'success');
  renderAll();

  // Check for nearby heat risk
  if (closestWard && closestWard.assessment) {
    checkNearbyHeatRisk(lat, lng, closestWard, closestZone);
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

  const message = `${ward.name} is ${distance.toFixed(1)} km away. ${ward.assessment.tier.label} heat risk detected.`;
  showToast(`⚠️ ${message}`, 'warning');
}

function handleLocationError(error) {
  console.log('GPS error:', error.code, error.message);

  if (error.code === 1) {
    showToast('Location permission denied. Enable in browser settings to find nearest cooling centre.', 'warning');
  } else if (error.code === 2 || error.code === 3) {
    showToast('Location unavailable. Please try again.', 'error');
  }
}

function showToast(message, type = 'info') {
  const toast = document.querySelector('#toast');
  if (!toast) return;

  const colors = {
    info: 'rgba(66, 217, 255, 0.45)',
    success: 'rgba(0, 255, 150, 0.55)',
    warning: 'rgba(255, 180, 0, 0.55)',
    error: 'rgba(255, 70, 70, 0.55)'
  };

  const dots = {
    info: '#00d9ff',
    success: '#00ff96',
    warning: '#ffb400',
    error: '#ff4646'
  };

  toast.innerHTML = `
    <div class="gps-status ${type}" style="border-color: ${colors[type]}">
      <span class="gps-status-dot" style="background: ${dots[type]}"></span>
      ${message}
    </div>
  `;

  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 5000);
}

async function init() {
  await fetchWards();
  await fetchWeather();
  renderAll();

  // Start weather polling (60s)
  state._weatherPollTimer = setInterval(fetchWeather, 60 * 1000);

  // Initial GPS attempt (silent)
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      handleUserLocation,
      () => {}, // Silent fail
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }
}

init();