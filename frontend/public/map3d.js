// Simplified MapLibre map initialization for integration into app.js
export function create3DMap(containerId, wards, coolingZones, state) {
  const map3d = new maplibregl.Map({
    container: containerId,
    style: "https://tiles.openfreemap.org/styles/liberty",
    center: [77.209, 28.6139],
    zoom: 10.5,
    pitch: 55,
    bearing: -15
  });

  map3d.addControl(new maplibregl.NavigationControl(), "top-right");

  map3d.on("load", () => {
    // Add ward circles
    const wardFeatures = wards.map((ward) => {
      const a = ward.assessment;
      let color = a.tier.color;
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: [ward.lng, ward.lat] },
        properties: { name: ward.name, id: ward.id, color: color }
      };
    });

    map3d.addSource("wards", {
      type: "geojson",
      data: { type: "FeatureCollection", features: wardFeatures }
    });

    map3d.addLayer({
      id: "ward-circles",
      type: "circle",
      source: "wards",
      paint: {
        "circle-radius": 10,
        "circle-color": ["get", "color"],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#ffffff"
      }
    });

    // Add cooling centres
    const coolingFeatures = coolingZones.map((zone) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [zone.lng, zone.lat] },
      properties: { name: zone.name }
    }));

    map3d.addSource("cooling", {
      type: "geojson",
      data: { type: "FeatureCollection", features: coolingFeatures }
    });

    map3d.addLayer({
      id: "cooling-markers",
      type: "symbol",
      source: "cooling",
      layout: {
        "text-field": "❄",
        "text-size": 20,
        "icon-allow-overlap": true
      }
    });

    // Ward Click Handler
    map3d.on("click", "ward-circles", (e) => {
      const wardId = e.features[0].properties.id;
      if (wardId) {
        state.selectedWardId = wardId;
        // Trigger render from main app state if exposed
        if(window.render) window.render();
      }
    });
  });

  return map3d;
}
