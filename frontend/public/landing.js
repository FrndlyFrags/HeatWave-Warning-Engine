/**
 * ThermaEngine Landing Page Logic
 * - Fetches live data from /api/wards and /api/weather
 * - Populates hero readout, readings table, methodology figures
 * - GSAP animations (entrance, scroll reveal, heat ramp count-up)
 * - Respects prefers-reduced-motion
 */

(function () {
  'use strict';

  // ============================================================
  // CONFIG & STATE
  // ============================================================
  const HOUR = 14; // demo hour
  const ENDPOINTS = {
    wards: `/api/wards?hour=${HOUR}`,
    weather: '/api/weather'
  };

  let wardsData = null;
  let weatherData = null;

  // ============================================================
  // UTILITY FUNCTIONS
  // ============================================================
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function fmt(n, dp = 1) { return Number(n).toFixed(dp); }
  function fmtInt(n) { return Math.round(Number(n)).toLocaleString(); }

  // Heat tier from HTSI (mirrors risk-engine.js)
  function getTier(htsi) {
    if (htsi >= 80) return { level: 5, label: 'Extreme', color: '#ec4899' };
    if (htsi >= 65) return { level: 4, label: 'High', color: '#ef4444' };
    if (htsi >= 48) return { level: 3, label: 'Elevated', color: '#f59e0b' };
    if (htsi >= 20) return { level: 2, label: 'Moderate', color: '#eab308' };
    return { level: 1, label: 'Low', color: '#22c55e' };
  }

  // Map HTSI (0-100) to ramp position (0-100%)
  function htsiToRamp(htsi) { return Math.min(100, Math.max(0, htsi)); }

  // ============================================================
  // DATA FETCHING
  // ============================================================
  async function fetchData() {
    try {
      const [wardsRes, weatherRes] = await Promise.all([
        fetch(ENDPOINTS.wards),
        fetch(ENDPOINTS.weather)
      ]);

      if (wardsRes.ok) {
        const data = await wardsRes.json();
        wardsData = Array.isArray(data) ? data : [];
      }
      if (weatherRes.ok) {
        const data = await weatherRes.json();
        weatherData = data.ok ? data : null;
      }
    } catch (e) {
      console.warn('[Landing] Fetch failed, using fallbacks:', e);
    }
    // Fallback static data if fetch fails
    if (!wardsData || wardsData.length === 0) {
      wardsData = getFallbackWards();
    }
    if (!weatherData) {
      weatherData = getFallbackWeather();
    }
  }

  function getFallbackWards() {
    return [
      { id: 'DEL-MCD-064', name: 'Wazirpur', lat: 28.705, lng: 77.17, assessment: { htsi: 89.6, tier: { level: 5, label: 'Extreme', color: '#ec4899' }, metrics: { wbgt: 33.7, heatIndex: 52, utci: 46.8, temp: 43.8, humidity: 55, wind: 2.1, solar: 850 } }, outdoor_worker_pct: 62, tin_roof_pct: 45, canopy_pct: 8, density_km2: 38000 },
      { id: 'DEL-MCD-042', name: 'Seelampur', lat: 28.68, lng: 77.28, assessment: { htsi: 82.1, tier: { level: 4, label: 'High', color: '#ef4444' }, metrics: { wbgt: 31.2, heatIndex: 48, utci: 42.1, temp: 41.5, humidity: 58, wind: 1.8, solar: 820 } }, outdoor_worker_pct: 52, tin_roof_pct: 55, canopy_pct: 5, density_km2: 42000 },
      { id: 'DEL-NDMC-012', name: 'Chanakyapuri', lat: 28.592, lng: 77.19, assessment: { htsi: 34.2, tier: { level: 2, label: 'Moderate', color: '#eab308' }, metrics: { wbgt: 26.1, heatIndex: 32, utci: 28.4, temp: 35.2, humidity: 45, wind: 3.2, solar: 650 } }, outdoor_worker_pct: 12, tin_roof_pct: 8, canopy_pct: 42, density_km2: 8500 }
    ];
  }

  function getFallbackWeather() {
    return { current: { temperature: 41.2, humidity: 52, windSpeed: 12, solarRadiation: 850, timestamp: '14:00 IST' }, source: 'IMD (fallback)' };
  }

  // ============================================================
  // DOM POPULATION
  // ============================================================
  function populateHero() {
    if (!wardsData?.length) return;

    // Find highest risk ward
    const topWard = wardsData.reduce((a, b) => (b.assessment?.htsi > a.assessment?.htsi ? b : a));
    const a = topWard.assessment;
    const tier = getTier(a.htsi);

    // Live temp card
    $('#liveTemp').textContent = fmt(a.metrics.temp);
    $('#liveWard').textContent = topWard.name.toLowerCase();
    $('#liveWbgt').textContent = fmt(a.metrics.wbgt);
    $('#liveHi').textContent = Math.round(a.metrics.heatIndex);
    $('#liveUtci').textContent = fmt(a.metrics.utci);

    // Heat ramp
    const rampPct = htsiToRamp(a.htsi);
    $('#rampFill').style.width = `${rampPct}%`;
    $('#rampThumb').style.left = `${rampPct}%`;

    // Active alert
    if (tier.level >= 4) {
      $('#alertBadge').textContent = `tier ${tier.level} ${tier.label.toLowerCase()}`;
      $('#alertBadge').style.background = tier.color;
      $('#alertText').textContent = 'midday labor pause 11:30 to 16:30';
      $('#activeAlert').hidden = false;
    }

    // Ward count
    $('#statWards').textContent = wardsData.length;
  }

  function populateReadingsTable() {
    const container = $('#wardsTable');
    if (!container || !wardsData?.length) return;

    // Sort by HTSI desc, take top 5
    const sorted = [...wardsData].sort((a, b) => (b.assessment?.htsi || 0) - (a.assessment?.htsi || 0)).slice(0, 5);

    container.innerHTML = sorted.map(ward => {
      const a = ward.assessment;
      const tier = getTier(a?.htsi || 0);
      // Determine primary trigger
      let trigger = 'elevated heat';
      if ((ward.outdoor_worker_pct || 0) >= 50) trigger = `${ward.outdoor_worker_pct}% outdoor workers`;
      else if ((ward.tin_roof_pct || 0) >= 40) trigger = `${ward.tin_roof_pct}% tin roofs`;
      else if ((ward.canopy_pct || 100) < 10) trigger = 'low canopy cover';

      return `
        <div class="table-row" role="row">
          <span class="td-name" role="cell">${ward.name}</span>
          <span class="td-num" role="cell">${fmt(a.htsi)}</span>
          <span class="td-tier td-tier--${tier.level}" role="cell">${tier.level}</span>
          <span class="td-trigger" role="cell">${trigger}</span>
        </div>
      `;
    }).join('');
  }

  function populateMethodology() {
    if (!wardsData?.length) return;

    const topWard = wardsData.reduce((a, b) => (b.assessment?.htsi > a.assessment?.htsi ? b : a));
    const a = topWard.assessment;
    const scores = a.scores || {};

    $('#methodWbgt').textContent = fmt(a.metrics.wbgt);
    $('#methodExposure').textContent = fmt(scores.exposure || 0);
    $('#methodVuln').textContent = fmt(scores.vulnerability || 0);
  }

  // ============================================================
  // GSAP ANIMATIONS
  // ============================================================
  function initAnimations() {
    if (typeof gsap === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      // Show all content immediately
      $$('.reveal').forEach(el => el.classList.add('reveal--visible'));
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    // Hero entrance stagger
    const heroTl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.8 } });
    heroTl
      .from('.hero-text .display-xl', { y: 40, opacity: 0 })
      .from('.hero-text .lead', { y: 20, opacity: 0 }, '-=0.4')
      .from('.hero-actions .btn', { y: 20, opacity: 0, stagger: 0.1 }, '-=0.3')
      .from('.hero-meta .meta-line', { y: 15, opacity: 0, stagger: 0.08 }, '-=0.3')
      .from('.thermal-readout', { y: 40, opacity: 0, scale: 0.98 }, '-=0.5');

    // Heat ramp fill + count-up
    const rampFill = $('#rampFill');
    const rampThumb = $('#rampThumb');
    const liveTemp = $('#liveTemp');
    const liveWbgt = $('#liveWbgt');
    const liveHi = $('#liveHi');
    const liveUtci = $('#liveUtci');

    if (rampFill && rampThumb) {
      const targetWidth = parseFloat(rampFill.style.width) || 0;
      gsap.fromTo(rampFill, { width: '0%' }, { width: `${targetWidth}%`, duration: 1.2, ease: 'power2.out', delay: 0.6 });
      gsap.fromTo(rampThumb, { left: '0%' }, { left: `${targetWidth}%`, duration: 1.2, ease: 'power2.out', delay: 0.6 });
    }

    // Count-up numbers
    const countUp = (el, target) => {
      if (!el) return;
      const obj = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 1.5,
        ease: 'power2.out',
        delay: 0.8,
        onUpdate: () => el.textContent = fmt(obj.val)
      });
    };

    countUp(liveTemp, parseFloat(liveTemp.textContent) || 0);
    countUp(liveWbgt, parseFloat(liveWbgt.textContent) || 0);
    countUp(liveHi, parseFloat(liveHi.textContent) || 0);
    countUp(liveUtci, parseFloat(liveUtci.textContent) || 0);

    // Scroll reveal for sections
    $$('.section').forEach(section => {
      gsap.from(section.querySelectorAll('.section-head, .section-lead, .readings-table, .step, .weight-note'), {
        y: 30,
        opacity: 0,
        duration: 0.7,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 80%',
          toggleActions: 'play none none reverse'
        }
      });
    });

    // Table rows stagger
    gsap.from('.table-row', {
      x: -20,
      opacity: 0,
      duration: 0.5,
      stagger: 0.06,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: '#wardsTable',
        start: 'top 85%'
      }
    });

    // Pipeline steps
    gsap.from('.step', {
      y: 30,
      opacity: 0,
      duration: 0.6,
      stagger: 0.12,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: '.pipeline',
        start: 'top 80%'
      }
    });
  }

  // ============================================================
  // INIT
  // ============================================================
  async function init() {
    await fetchData();
    populateHero();
    populateReadingsTable();
    populateMethodology();
    initAnimations();
  }

  // Run when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();