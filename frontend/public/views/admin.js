/* Admin views: the auth gate and the dense operations console.
   Art-directed rebuild: security banners, confirmation modals,
   hand-built SVG data viz (tier distribution, ward ranking + sparklines),
   labelled axes, tabular numerals, zero emoji. */

import { state } from "../core/state.js";
import { coolingZones } from "../shared-ui.js";
import { getIcon } from "../lib/icons.js";

export function adminLoginView() {
  return `
    <section class="admin-auth panel-full">
      <div class="admin-auth-card">
        <div class="admin-auth-icon">${getIcon('shield')}</div>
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
          <span aria-hidden="true">${getIcon('shield')}</span> Restricted Government Control Centre
        </div>
      </div>
    </section>
  `;
}

export function governmentControlCentre() {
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

  // Tier distribution for SVG bar chart
  const tierCounts = [0, 0, 0, 0, 0]; // 1..5
  wards.forEach(w => {
    const lvl = Number(w.assessment?.tier?.level || 1) - 1;
    if (lvl >= 0 && lvl < 5) tierCounts[lvl]++;
  });

  return `
    <div class="government-console panel-full">
      <!-- Security banner -->
      <header class="gov-security-banner" role="status" aria-live="polite">
        <span class="sec-badge">${getIcon('shield')} AUTHORIZED GOVERNMENT SYSTEM</span>
        <span class="sec-id">SESSION: ${generateSessionId()}</span>
        <span class="sec-time" id="secTime"></span>
      </header>

      <section class="gov-header panel-full">
        <div>
          <span class="panel-eyebrow">AUTHORIZED OPERATIONS</span>
          <h1 class="panel-title">GOVERNMENT HEAT RESPONSE<span>CONTROL CENTRE</span></h1>
          <p class="gov-subtitle">Delhi NCR · Heatwave Intelligence &amp; Response System</p>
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
          <span class="gov-badge gov-badge-live">${getIcon('fire')} LIVE</span>
        </div>
        <div class="gov-stats">
          <div class="gov-stat">
            <span class="gov-stat-label">CRITICAL WARDS</span>
            <div class="gov-stat-value num">${criticalWards.length}</div>
            <small class="gov-stat-desc">Tier 5 · Extreme</small>
          </div>
          <div class="gov-stat">
            <span class="gov-stat-label">HIGH-RISK WARDS</span>
            <div class="gov-stat-value num">${highRiskWards.length}</div>
            <small class="gov-stat-desc">Tier 3+</small>
          </div>
          <div class="gov-stat">
            <span class="gov-stat-label">PEAK HTSI</span>
            <div class="gov-stat-value num">${extremeHTSI}</div>
            <small class="gov-stat-desc">Highest ward score</small>
          </div>
          <div class="gov-stat">
            <span class="gov-stat-label">AVERAGE HTSI</span>
            <div class="gov-stat-value num">${averageHTSI}</div>
            <small class="gov-stat-desc">Across monitored wards</small>
          </div>
        </div>

        <!-- Tier Distribution SVG Chart -->
        <div class="gov-chart" aria-label="Heat tier distribution across wards">
          <h3 class="chart-title">TIER DISTRIBUTION</h3>
          <div class="tier-distribution" role="img" aria-label="Bar chart showing ward count per heat tier">
            <svg class="tier-svg" viewBox="0 0 400 140" aria-hidden="true">
              ${tierCounts.map((count, i) => {
                const tier = i + 1;
                const maxCount = Math.max(...tierCounts, 1);
                const barHeight = (count / maxCount) * 90;
                const y = 120 - barHeight;
                const color = getTierColor(tier);
                return `
                  <g class="tier-bar" data-tier="${tier}">
                    <rect x="${40 + i * 70}" y="${y}" width="48" height="${barHeight}" fill="${color}" rx="2"/>
                    <text x="${64 + i * 70}" y="${y - 8}" class="bar-value" text-anchor="middle" fill="var(--color-ink)">${count}</text>
                    <text x="${64 + i * 70}" y="138" class="bar-label" text-anchor="middle" fill="var(--color-muted)">T${tier}</text>
                  </g>
                `;
              }).join('')}
              <!-- Y-axis -->
              <line x1="28" y1="20" x2="28" y2="120" stroke="var(--color-rule)" stroke-width="1"/>
              <line x1="28" y1="120" x2="372" y2="120" stroke="var(--color-rule)" stroke-width="1"/>
              <text x="10" y="40" class="axis-label" text-anchor="end" fill="var(--color-muted)" font-size="10">Wards</text>
            </svg>
          </div>
        </div>
      </section>

      <section class="gov-section">
        <div class="gov-section-header">
          <div class="gov-section-title-row">
            <span class="gov-section-eyebrow">AUTHORIZED ACTION</span>
            <h2 class="gov-section-title">Alert Command</h2>
          </div>
          <span class="gov-badge gov-badge-restricted">${getIcon('alert')} GOVERNMENT ONLY</span>
        </div>
        <div class="gov-command">
          <div class="gov-command-info">
            <div class="gov-command-icon">${getIcon('alert')}</div>
            <div class="gov-command-text">
              <h3>Issue Geo-Targeted Heat Alert</h3>
              <p>Select a ward and prepare an official heat-risk notification for the selected area.</p>
            </div>
          </div>
          <div class="gov-command-form">
            <label>TARGET WARD<select id="govAlertWard">${wards.map((ward) => `<option value="${ward.id}">${ward.name}</option>`).join("")}</select></label>
            <label>ALERT LEVEL<select id="govAlertLevel"><option value="HIGH">HIGH</option><option value="EXTREME">EXTREME</option></select></label>
            <label>OFFICIAL MESSAGE<textarea id="govAlertMessage" rows="4">Extreme heat conditions detected. Avoid prolonged outdoor exposure and use designated cooling centres.</textarea></label>
            <button id="issueGovAlert" class="btn btn--danger gov-primary-btn">${getIcon('alert')} ISSUE HEAT ALERT</button>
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
            <span class="gov-response-label">${getIcon('cooling')} COOLING CENTRES</span>
            <div class="gov-response-value num">${coolingZones.length}</div>
            <small class="gov-response-desc">Registered locations</small>
          </div>
          <div class="gov-response-card">
            <span class="gov-response-label">${getIcon('map')} MONITORED WARDS</span>
            <div class="gov-response-value num">${wards.length}</div>
            <small class="gov-response-desc">Active intelligence coverage</small>
          </div>
          <div class="gov-response-card">
            <span class="gov-response-label">${getIcon('shield')} RISK ENGINE</span>
            <div class="gov-response-value online-text">ONLINE</div>
            <small class="gov-response-desc">Deterministic assessment</small>
          </div>
          <div class="gov-response-card">
            <span class="gov-response-label">${getIcon('solar')} WEATHER FEED</span>
            <div class="gov-response-value ${state.weather ? "online-text" : ""}">${state.weather ? "ONLINE" : "OFFLINE"}</div>
            <small class="gov-response-desc">${state.weather ? "Live data available" : "Data unavailable"}</small>
          </div>
        </div>
      </section>

      <!-- Ward Ranking with Sparklines -->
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
              .slice(0, 8)
              .map((ward) => {
                const sparkline = generateSparkline(ward);
                return `
                  <div class="gov-priority-row" data-ward-id="${ward.id}">
                    <div class="priority-bar" style="background:${ward.assessment.tier.color || '#ef4444'}"></div>
                    <div class="priority-info">
                      <div class="priority-name">${ward.name}</div>
                      <div class="priority-meta">HTSI ${ward.assessment.htsi} · ${ward.assessment.tier.label}</div>
                    </div>
                    <div class="priority-sparkline" aria-label="7-day HTSI trend">${sparkline}</div>
                    <button class="btn btn--ghost btn--sm priority-btn gov-view-ward" data-gov-ward="${ward.id}">${getIcon('map')} VIEW WARD</button>
                  </div>
                `;
              })
              .join("")
          }
          ${
            highRiskWards.length === 0
              ? `<div class="gov-empty">${getIcon('check')} No high-risk wards currently detected.</div>`
              : ""
          }
        </div>
      </section>

      <footer class="gov-footer">
        <span>THERMAENGINE · NCR HEAT COMMAND</span>
        <button id="adminLogoutBtn" class="gov-logout">${getIcon('chevron')} SIGN OUT</button>
      </footer>
    </div>
  `;
}

function generateSessionId() {
  return 'THM-' + Math.random().toString(36).substring(2, 10).toUpperCase();
}

function getTierColor(tier) {
  switch(tier) {
    case 1: return 'var(--heat-1)';
    case 2: return 'var(--heat-2)';
    case 3: return 'var(--heat-3)';
    case 4: return 'var(--heat-4)';
    case 5: return 'var(--heat-5)';
    default: return 'var(--heat-1)';
  }
}

function generateSparkline(ward) {
  // Generate 7-day mock trend data for the ward (in real app, this would come from API)
  const base = ward.assessment?.htsi || 50;
  const data = [];
  for (let i = 0; i < 7; i++) {
    const variance = (Math.random() - 0.5) * 10;
    data.push(Math.max(0, Math.min(100, base + variance)));
  }
  const max = Math.max(...data, 1);
  const min = Math.min(...data);
  const range = max - min || 1;
  return `
    <svg class="sparkline" viewBox="0 0 120 30" aria-hidden="true">
      <polyline
        fill="none"
        stroke="var(--accent)"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        points="${data.map((v, i) => `${(i / 6) * 120},${25 - ((v - min) / range) * 20}`).join(' ')}"
      />
    </svg>
  `;
}
