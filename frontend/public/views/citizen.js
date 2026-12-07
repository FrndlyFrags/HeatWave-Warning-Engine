/* Citizen / public view (served at `/` via landing.html).
   Art-directed rebuild: generative heat-field background, ScrollTrigger reveals,
   interactive ward risk explorer, zero emoji. */

import {
  coolingZones,
  distanceInKm,
  nearestWard
} from '../shared-ui.js';

import { getIcon } from '../lib/icons.js';
import { initHeatField } from '../lib/heatfield.js';
import { animateCountUp, isReducedMotion, DURATIONS, EASINGS } from '../lib/motion.js';

const state = {
  wards: [],
  weather: null,
  weatherLoading: false,
  weatherError: null,
  userLocation: null,
  _weatherPollTimer: null,
  _heatField: null
};

function selectedWard() {
  if (state.userLocation) {
    return nearestWard(state.wards, state.userLocation.lat, state.userLocation.lng);
  }
  return [...state.wards].sort((a, b) =>
    (b.assessment?.htsi || 0) - (a.assessment?.htsi || 0)
  )[0];
}

function locateUser() {
  if (!navigator.geolocation) {
    showToast('Location is unavailable — it only works over HTTPS or localhost. Check how you opened the site.', 'error');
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
  state.userLocation = {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: position.coords.accuracy,
    timestamp: Date.now()
  };

  const closestWard = nearestWard(state.wards, state.userLocation.lat, state.userLocation.lng);
  showToast(`${getIcon('locate')} Location found · Nearest ward: ${closestWard?.name || 'Delhi NCR'}`, 'success');
  renderAll();
}

function handleLocationError(error) {
  if (error.code === 1) {
    showToast(`${getIcon('shield')} Location is BLOCKED for this site. Click the lock/icon in the address bar → Site settings → Location → Allow, then reload.`, 'error');
  } else if (error.code === 2) {
    showToast('GPS position unknown. Check your device location/GPS and try again.', 'error');
  } else {
    showToast('Location request timed out. Try again.', 'error');
  }
}

/* ============================================================
   HEAT-FIELD INITIALIZATION
   ============================================================ */
function initHeatFieldCanvas() {
  const canvas = document.querySelector('#heatFieldCanvas');
  if (!canvas || state._heatField) return;

  // Intensity driven by average HTSI across wards (0..1)
  const avgHTSI = state.wards.length
    ? state.wards.reduce((s, w) => s + (w.assessment?.htsi || 0), 0) / state.wards.length / 100
    : 0.5;

  state._heatField = initHeatField(canvas, {
    intensity: Math.max(0.15, Math.min(1, avgHTSI)),
    speed: 0.06
  });
}

/* ============================================================
   RENDER HERO READOUT (live thermal card)
   ============================================================ */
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

  const rampPercent = Math.min(100, htsi);

  el.innerHTML = `
    <div class="thermal-readout well">
      <div class="readout-header">
        <span class="readout-label">live thermal readout<span class="label-demo">delhi ncr</span></span>
        <span class="status-dot" style="background:${tier.color || '#22c55e'}"></span>
      </div>
      <div class="readout-temp">
        <span class="num display-xl" id="liveHTSI" style="color:${tier.color || '#22c55e'}">0.0</span>
        <span class="unit">HTSI · ${ward.name}</span>
      </div>
      <div class="readout-metrics">
        <div class="metric-row">
          <span class="metric-label">wbgt</span>
          <span class="metric-val num" id="liveWBGT">0.0</span>°C
        </div>
        <div class="metric-row">
          <span class="metric-label">heat index</span>
          <span class="metric-val num" id="liveHI">0.0</span>°C
        </div>
        <div class="metric-row">
          <span class="metric-label">utci</span>
          <span class="metric-val num" id="liveUTCI">0.0</span>°C
        </div>
      </div>
      <div class="heat-ramp">
        <div class="ramp-track">
          <div class="ramp-fill" style="width:0%"></div>
          <div class="ramp-thumb" style="left:0%"></div>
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

  // Animate numbers on first render
  const htsiEl = document.querySelector('#liveHTSI');
  const wbgtEl = document.querySelector('#liveWBGT');
  const hiEl = document.querySelector('#liveHI');
  const utcEl = document.querySelector('#liveUTCI');
  const fillEl = document.querySelector('.ramp-fill');
  const thumbEl = document.querySelector('.ramp-thumb');

  if (!isReducedMotion()) {
    animateCountUp(htsiEl, htsi, DURATIONS.narrative, 1);
    animateCountUp(wbgtEl, wbgt, DURATIONS.narrative, 1);
    animateCountUp(hiEl, heatIndex, DURATIONS.narrative, 1);
    animateCountUp(utcEl, utci, DURATIONS.narrative, 1);
  } else {
    htsiEl.textContent = htsi.toFixed(1);
    wbgtEl.textContent = wbgt.toFixed(1);
    hiEl.textContent = heatIndex.toFixed(1);
    utcEl.textContent = utci.toFixed(1);
  }

  // Animate ramp fill
  setTimeout(() => {
    if (fillEl) fillEl.style.width = `${rampPercent}%`;
    if (thumbEl) thumbEl.style.left = `${rampPercent}%`;
  }, 100);
}

function getTierAction(level) {
  switch(level) {
    case 5: return 'Emergency conditions · Stay indoors · Activate cooling centres';
    case 4: return 'Immediate heat-safety action required · Avoid all outdoor exposure';
    case 3: return 'Protect vulnerable groups · Limit outdoor activity 11:00–16:00';
    case 2: return 'Increase precautions · Stay hydrated and seek shade';
    default: return 'Conditions normal · Routine monitoring';
  }
}

/* ============================================================
   WARD RISK EXPLORER (interactive list with hover/focus)
   ============================================================ */
function renderRiskExplorer() {
  const el = document.querySelector('#public-risk');
  if (!el || !state.wards.length) return;

  const wards = [...state.wards].sort((a, b) =>
    (b.assessment?.htsi || 0) - (a.assessment?.htsi || 0)
  );

  el.innerHTML = `
    <section class="panel risk-explorer">
      <div class="risk-header">
        <div>
          <span class="eyebrow">current heat risk</span>
          <h2>Ward Risk Explorer</h2>
          <p class="muted">All 22 MCD &amp; NDMC wards ranked by HTSI</p>
        </div>
        <button class="btn btn--ghost detect-location-btn" id="detectLocationBtn">
          ${getIcon('locate')} Detect My Location
        </button>
      </div>
      <div class="ward-list" role="list" aria-label="Wards by heat risk">
        ${wards.map((ward, idx) => {
          const a = ward.assessment;
          const tier = a?.tier || {};
          const htsi = a?.htsi || 0;
          const isSelected = ward.id === state.selectedWardId;
          return `
            <article class="ward-row ${isSelected ? 'selected' : ''}" data-ward-id="${ward.id}" tabindex="0" role="listitem" aria-selected="${isSelected}">
              <div class="ward-rank">${idx + 1}</div>
              <div class="ward-info">
                <div class="ward-name">${ward.name}</div>
                <div class="ward-meta">${ward.id} · ${getIcon('map')} ${ward.lat.toFixed(4)}°N, ${ward.lng.toFixed(4)}°E</div>
              </div>
              <div class="ward-htsi">
                <span class="num" style="color:${tier.color || '#22c55e'}">${htsi.toFixed(1)}</span>
                <span class="tier-badge" style="background:${tier.color || '#22c55e'}">${tier.label || 'LOW'}</span>
              </div>
              <div class="ward-mini-ramp" aria-hidden="true">
                <div class="mini-fill" style="width:${Math.min(100, htsi)}%; background:${tier.color || '#22c55e'}"></div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>
  `;

  document.querySelector('#detectLocationBtn')?.addEventListener('click', locateUser);

  // Click / keyboard navigation
  document.querySelectorAll('.ward-row').forEach(row => {
    const activate = () => {
      state.selectedWardId = row.dataset.wardId;
      document.querySelectorAll('.ward-row').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');
      renderAll();
    };
    row.addEventListener('click', activate);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
    });
  });
}

/* ============================================================
   WEATHER CARD
   ============================================================ */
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
        <div class="kpi"><label>${getIcon('temp')} TEMPERATURE</label><b>${temp}°</b>C</div>
        <div class="kpi"><label>${getIcon('humidity')} HUMIDITY</label><b>${humidity}%</b></div>
        <div class="kpi"><label>${getIcon('wind')} WIND</label><b>${wind}</b> km/h</div>
        <div class="kpi"><label>${getIcon('solar')} SOLAR</label><b>${solar}</b> W/m²</div>
      </div>
      <p class="weather-meta">Source: ${weather.source || 'IMD'} · Updated: ${w.timestamp || 'Just now'} IST</p>
    </section>
  `;
}

/* ============================================================
   SAFETY ACTIONS
   ============================================================ */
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

/* ============================================================
   COOLING CENTRES
   ============================================================ */
function renderCoolingCentre(ward, weather) {
  const el = document.querySelector('#public-cooling');
  if (!el) return;

  const hasLoc = !!state.userLocation;

  const zones = [...coolingZones]
    .map((zone) => ({
      ...zone,
      distance: hasLoc
        ? distanceInKm(state.userLocation.lat, state.userLocation.lng, zone.lat, zone.lng)
        : null
    }))
    .sort((a, b) => (hasLoc ? a.distance - b.distance : 0));

  const listHtml = zones.map((zone) => `
    <div class="cooling-row">
      <div>
        <span class="cooling-type">${zone.type}</span>
        <h3>${zone.name}</h3>
        <p class="cooling-distance">${
          hasLoc ? `${zone.distance.toFixed(1)} km from you` : `Ward: ${zone.wardId}`
        }</p>
      </div>
      <a class="btn btn--ghost" href="https://maps.google.com/?q=${zone.lat},${zone.lng}" target="_blank" rel="noopener">
        ${getIcon('map')} OPEN IN MAPS
      </a>
    </div>
  `).join('');

  el.innerHTML = `
    <section class="panel cooling-card">
      <p class="eyebrow">${hasLoc ? 'nearest cooling centres' : 'cooling centres'}</p>
      <div class="cooling-list">
        ${listHtml}
      </div>
      ${hasLoc ? '' : `
        <button class="btn btn--ghost detect-location-btn" id="detectLocationBtn2">${getIcon('locate')} Detect My Location (sort by distance)</button>
      `}
    </section>
  `;

  document.querySelector('#detectLocationBtn2')?.addEventListener('click', locateUser);
}

/* ============================================================
   DATA FETCHING
   ============================================================ */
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
  renderRiskExplorer();
  renderWeatherCard(state.weather);
  renderSafetyActions();
  renderCoolingCentre(ward, state.weather);
}

/* ============================================================
   TOAST (local copy to avoid circular deps)
   ============================================================ */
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

  if (state._toastTimer) clearTimeout(state._toastTimer);
  state._toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    state._toastTimer = null;
  }, 6000);
}

/* ============================================================
   SCROLL-TRIGGER REVEALS (GSAP)
   ============================================================ */
function initScrollReveals() {
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  if (isReducedMotion()) return;

  gsap.registerPlugin(ScrollTrigger);

  const sections = document.querySelectorAll('.section');
  sections.forEach((section, i) => {
    gsap.from(section, {
      y: 40,
      opacity: 0,
      duration: DURATIONS.medium / 1000,
      ease: EASINGS.outExpo,
      scrollTrigger: {
        trigger: section,
        start: 'top 80%',
        toggleActions: 'play none none reverse'
      }
    });
  });

  // Hero text stagger
  gsap.from('.hero-text > *', {
    y: 30,
    opacity: 0,
    duration: DURATIONS.medium / 1000,
    ease: EASINGS.outExpo,
    stagger: 0.12,
    delay: 0.2
  });
}

/* ============================================================
   INIT
   ============================================================ */
export async function init() {
  await fetchWards();
  await fetchWeather();
  renderAll();
  initHeatFieldCanvas();
  initScrollReveals();

  // Start weather polling (60s)
  state._weatherPollTimer = setInterval(fetchWeather, 60 * 1000);

  // Ask for location permission on visit
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      handleUserLocation,
      handleLocationError,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }
}
