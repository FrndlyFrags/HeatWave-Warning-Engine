/* Cooling-resources view. Pure builder over shared-ui data. */
import { coolingZones } from "../shared-ui.js";

export function resourceView() {
  return `
    <section class="panel panel-full">
      <div class="panel-header">
        <div class="panel-title-row">
          <span class="panel-eyebrow">COOLING ZONES</span>
          <h2 class="panel-title">Cooling centres and heat-care locations</h2>
        </div>
      </div>
      <div class="panel-body">
        <div class="resources-grid">
          ${coolingZones.map((zone) => `
            <div class="resource-card">
              <span class="resource-type">${zone.type}</span>
              <h3 class="resource-name">${zone.name}</h3>
              <div class="resource-coords">Lat: ${zone.lat}, Lng: ${zone.lng}</div>
              <div class="resource-ward">Ward: ${zone.wardId}</div>
            </div>
          `).join("")}
        </div>
      </div>
    </section>
  `;
}
