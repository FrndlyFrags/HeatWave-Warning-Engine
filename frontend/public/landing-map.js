const landingMap = L.map("landingMap", {
  zoomControl: false,
  scrollWheelZoom: false
}).setView([28.6139, 77.209], 10);

L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors"
  }
).addTo(landingMap);

const coolingZones = [
  { name: "Wazirpur Community Cooling Hall", lat: 28.705, lng: 77.17 },
  { name: "Chanakyapuri Civic Centre", lat: 28.592, lng: 77.19 },
  { name: "Govindpuri Relief Hall", lat: 28.537, lng: 77.258 },
  { name: "ESIC Okhla Heat Casualty Ward", lat: 28.535, lng: 77.274 },
  { name: "Dwarka Community Cooling Centre", lat: 28.572, lng: 77.052 }
];

/* Creates a visual six-sided ward boundary around each ward location */
function createWardPolygon(lat, lng, size) {
  const points = [];

  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;

    points.push([
      lat + Math.sin(angle) * size,
      lng + Math.cos(angle) * size * 1.18
    ]);
  }

  return points;
}

fetch("/api/wards?hour=14")
  .then((response) => response.json())
  .then((wards) => {
    wards.forEach((ward, index) => {
      const assessment = ward.assessment;
      const colour = assessment.tier.color;

      /* Larger visual area for higher-density wards */
      const boundarySize =
        ward.density_km2 > 35000
          ? 0.018
          : ward.density_km2 > 20000
          ? 0.023
          : 0.029;

      const polygon = L.polygon(
        createWardPolygon(ward.lat, ward.lng, boundarySize),
        {
          color: colour,
          weight: 2,
          opacity: 0.95,
          fillColor: colour,
          fillOpacity: 0.22,
          dashArray: "4 4"
        }
      ).addTo(landingMap);

      polygon.bindPopup(`
        <div style="font-family:Arial;min-width:175px">
          <b>${ward.name}</b><br>
          <small>${ward.id}</small><br><br>
          <b style="color:${colour}">
            TIER ${assessment.tier.level} · ${assessment.tier.label}
          </b><br>
          HTSI: ${assessment.htsi}/100<br>
          WBGT: ${assessment.metrics.wbgt}°C<br><br>
          <a href="index.html">Open command dashboard →</a>
        </div>
      `);

      polygon.on("mouseover", () => {
        polygon.setStyle({
          weight: 4,
          fillOpacity: 0.5,
          dashArray: ""
        });
      });

      polygon.on("mouseout", () => {
        polygon.setStyle({
          weight: 2,
          fillOpacity: 0.22,
          dashArray: "4 4"
        });
      });

      L.circleMarker([ward.lat, ward.lng], {
        radius: 5,
        color: "#ffffff",
        weight: 1,
        fillColor: colour,
        fillOpacity: 1
      })
        .addTo(landingMap)
        .bindTooltip(
  ward.name,
  {
    permanent: false,
    direction: "top",
    offset: [0, -6],
    className: "ward-name-label"
  }
);
    });

    coolingZones.forEach((zone) => {
      L.marker([zone.lat, zone.lng])
        .addTo(landingMap)
        .bindPopup(`
          <b>❄ ${zone.name}</b><br>
          Cooling Zone
        `);
    });
  })
  .catch(() => {
    console.log("Map risk data could not be loaded.");
  });