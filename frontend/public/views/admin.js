/* Admin views: the auth gate and the dense operations console. Pure
   builders over `state`. The console's "issue alert" only toasts/logs in
   the old app (no server write) — behavior preserved. */
import { state } from "../core/state.js";
import { coolingZones } from "../shared-ui.js";

export function adminLoginView() {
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
